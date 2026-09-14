"""Turn the cached NASA POWER responses into the static JSON files the site reads.

Run order: geocode.py (once), fetch_power.py, then this file.
Outputs public/data/cities.json, public/data/series/<slug>.json and docs/data-summary.md.
"""
from __future__ import annotations

import datetime as dt
import json
import math
from pathlib import Path

import numpy as np
import pandas as pd

from analysis import (
    BASE_END,
    BASE_START,
    annual_summary,
    clean_fill,
    hot_days_per_year,
    mann_kendall,
    pettitt,
    window_mean,
    year_completeness,
)

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
CACHE = HERE / ".cache" / "power"
OUT = ROOT / "public" / "data"
DOCS = ROOT / "docs"

FIRST, LAST = 1981, 2025
EARLY = (1981, 1990)
RECENT = (2016, 2025)
MAX_MISSING_PER_YEAR = 0  # POWER gave complete series during the build, anything else should stop the run


def r(x: float, nd: int = 2) -> float:
    return float(round(x, nd))


def load_city(slug: str) -> tuple[pd.DatetimeIndex, np.ndarray, np.ndarray, dict]:
    raw = json.loads((CACHE / f"{slug}.json").read_text(encoding="utf-8"))
    fill = raw["header"]["fill_value"]
    p = raw["properties"]["parameter"]
    keys = sorted(p["T2M_MAX"].keys())
    dates = pd.to_datetime(keys, format="%Y%m%d")
    tmax = clean_fill(np.array([p["T2M_MAX"][k] for k in keys]), fill)
    tmean = clean_fill(np.array([p["T2M"][k] for k in keys]), fill)
    return pd.DatetimeIndex(dates), tmax, tmean, raw


def process_city(row: pd.Series) -> tuple[dict, dict, dict]:
    dates, tmax, tmean, raw = load_city(row["slug"])
    fill_count = int(np.isnan(tmax).sum() + np.isnan(tmean).sum())

    comp_max = year_completeness(dates, tmax, FIRST, LAST)
    comp_mean = year_completeness(dates, tmean, FIRST, LAST)
    worst = int(max(comp_max["missing"].max(), comp_mean["missing"].max()))
    if worst > MAX_MISSING_PER_YEAR:
        bad = comp_max[comp_max["missing"] > 0]["year"].tolist()
        raise SystemExit(f"{row['slug']}: incomplete years {bad}")

    ann = annual_summary(dates, tmax, tmean)
    hd = hot_days_per_year(dates, tmax, FIRST, LAST)
    years = ann.index.to_numpy()
    assert list(years) == list(range(FIRST, LAST + 1))

    base_tmax = window_mean(years, ann["tmax_mean"], BASE_START, BASE_END)
    base_tmean = window_mean(years, ann["tmean_mean"], BASE_START, BASE_END)
    hot = np.array([hd[y] for y in years])

    mk_max = mann_kendall(ann["tmax_mean"].to_numpy())
    mk_mean = mann_kendall(ann["tmean_mean"].to_numpy())
    mk_hot = mann_kendall(hot)

    def trend(mk: dict, nd: int = 3) -> dict:
        return {
            "per_decade": r(mk["slope"] * 10, nd),
            "ci_low": r(mk["ci_low"] * 10, nd),
            "ci_high": r(mk["ci_high"] * 10, nd),
            "p": float(f"{mk['p']:.3g}"),
            "tau": r(mk["tau"], 3),
            "significant": mk["significant"],
        }

    anomaly = ann["tmax_mean"].to_numpy() - base_tmax
    series = {
        "slug": row["slug"],
        "capital": row["capital"],
        "province": row["province"],
        "years": [int(y) for y in years],
        "tmax_mean": [r(v) for v in ann["tmax_mean"]],
        "tmean_mean": [r(v) for v in ann["tmean_mean"]],
        "tmax_highest": [r(v) for v in ann["tmax_highest"]],
        "hot_days": [r(v, 1) for v in hot],
        "anomaly_tmax": [r(v) for v in anomaly],
        "base": {"tmax_mean": r(base_tmax), "tmean_mean": r(base_tmean), "hot_days": r(float(np.mean(hot[: BASE_END - FIRST + 1])), 1)},
    }

    cp = pettitt(ann["tmax_mean"].to_numpy())
    # a significant cooling trend goes against almost every other city, so it gets checked for a step
    suspicious = mk_max["significant"] and mk_max["slope"] < 0
    hottest_idx = int(np.argmax(ann["tmax_mean"].to_numpy()))
    summary = {
        "slug": row["slug"],
        "capital": row["capital"],
        "province": row["province"],
        "lat": float(row["lat"]),
        "lon": float(row["lon"]),
        "elevation_m": raw["geometry"]["coordinates"][2],
        "trend_tmax": trend(mk_max),
        "trend_tmean": trend(mk_mean),
        "trend_hot_days": trend(mk_hot, 1),
        "tmax_early": r(window_mean(years, ann["tmax_mean"], *EARLY)),
        "tmax_recent": r(window_mean(years, ann["tmax_mean"], *RECENT)),
        "hot_days_early": r(window_mean(years, hot, *EARLY), 1),
        "hot_days_recent": r(window_mean(years, hot, *RECENT), 1),
        "hottest_year": int(years[hottest_idx]),
        "max_abs_anomaly": r(float(np.max(np.abs(anomaly)))),
        "change_point": {"first_year_after": int(years[cp["index"] + 1]), "p": float(f"{cp['p']:.3g}"), "shift": r(cp["shift"])},
        "suspicious_step": bool(suspicious and cp["p"] < 0.05),
    }
    check = {"slug": row["slug"], "days": len(dates), "nan_after_clean": fill_count, "worst_missing_year": worst,
             "api_version": raw["header"]["api"]["version"], "sources": raw["header"]["sources"],
             "tmax_fingerprint": float(np.round(np.nansum(tmax), 2))}
    return summary, series, check


def main() -> None:
    cities = pd.read_csv(HERE / "cities.csv", dtype={"lat": str, "lon": str})
    assert len(cities) == 38, f"expected 38 capitals, got {len(cities)}"
    assert cities["slug"].is_unique and cities["province"].is_unique
    assert cities[["lat", "lon", "capital_source", "coord_source"]].notna().all().all()

    (OUT / "series").mkdir(parents=True, exist_ok=True)
    summaries, checks = [], []
    for _, row in cities.iterrows():
        s, series, c = process_city(row)
        (OUT / "series" / f"{row['slug']}.json").write_text(json.dumps(series, separators=(",", ":")), encoding="utf-8")
        summaries.append(s)
        checks.append(c)
        print(f"{row['slug']:<15} Tmax {s['trend_tmax']['per_decade']:+.3f} C/dekade  p={s['trend_tmax']['p']:<8} "
              f"hari panas {s['hot_days_early']:5.1f} -> {s['hot_days_recent']:5.1f}")

    fp = pd.Series({c["slug"]: c["tmax_fingerprint"] for c in checks})
    shared = fp[fp.duplicated(keep=False)]
    shared_groups = [sorted(g.index.tolist()) for _, g in shared.groupby(shared)]

    all_anom = np.concatenate([np.abs(json.loads((OUT / "series" / f"{s['slug']}.json").read_text())["anomaly_tmax"]) for s in summaries])
    # 99th percentile instead of the max, so one odd city does not wash out the colours for the rest
    lock = math.ceil(float(np.percentile(all_anom, 99)) * 4) / 4
    ranked = sorted(summaries, key=lambda s: s["trend_tmax"]["per_decade"], reverse=True)
    for i, s in enumerate(ranked, 1):
        s["rank"] = i

    accessed = dt.datetime.fromtimestamp((CACHE / "jakarta.json").stat().st_mtime).date().isoformat()
    meta = {
        "source": "NASA Langley Research Center POWER Project, Daily API",
        "api_version": checks[0]["api_version"],
        "underlying": "MERRA-2 reanalysis",
        "parameters": ["T2M_MAX", "T2M"],
        "accessed": accessed,
        "period": [FIRST, LAST],
        "base_period": [BASE_START, BASE_END],
        "early_window": list(EARLY),
        "recent_window": list(RECENT),
        "stripes_limit": lock,
        "n_cities": len(summaries),
        "n_significant_tmax": sum(s["trend_tmax"]["significant"] for s in summaries),
        "n_significant_warming": sum(s["trend_tmax"]["significant"] and s["trend_tmax"]["per_decade"] > 0 for s in summaries),
        "suspicious_step": [s["slug"] for s in summaries if s["suspicious_step"]],
        "shared_grid_cells": shared_groups,
    }
    (OUT / "cities.json").write_text(json.dumps({"meta": meta, "cities": ranked}, indent=1), encoding="utf-8")
    write_summary(meta, ranked, checks)
    print(f"\nwrote {len(ranked)} cities, stripes limit +-{lock} C, significant {meta['n_significant_tmax']}/38, shared cells {shared_groups}")


def write_summary(meta: dict, ranked: list[dict], checks: list[dict]) -> None:
    DOCS.mkdir(exist_ok=True)
    lines = [
        "# Data summary (generated by pipeline/build.py)",
        "",
        f"Source: {meta['source']} {meta['api_version']}, {meta['underlying']}, accessed {meta['accessed']}.",
        f"Period {meta['period'][0]}-{meta['period'][1]}, base period {meta['base_period'][0]}-{meta['base_period'][1]}.",
        f"Days per city: {checks[0]['days']}. Missing values after replacing the -999 fill value: "
        f"{sum(c['nan_after_clean'] for c in checks)} across all cities. Worst year: {max(c['worst_missing_year'] for c in checks)} missing days.",
        f"Cities with a significant Tmax trend (Mann-Kendall, p < 0.05): {meta['n_significant_tmax']} of {meta['n_cities']}.",
        f"Of those, warming: {meta['n_significant_warming']}. Flagged as a likely data step (significant cooling plus a Pettitt break): "
        f"{', '.join(meta['suspicious_step']) or 'none'}.",
        f"Cities that landed in the same grid cell (identical series): {meta['shared_grid_cells'] or 'none'}.",
        f"Stripes colour scale locked at +-{meta['stripes_limit']} C for every city.",
        "",
        "| Rank | City | Province | Tmax trend (C/decade) | 95% CI | p | Tmean trend | Hot days 1981-1990 | Hot days 2016-2025 |",
        "|---|---|---|---|---|---|---|---|---|",
    ]
    for s in ranked:
        t = s["trend_tmax"]
        lines.append(
            f"| {s['rank']} | {s['capital']} | {s['province']} | {t['per_decade']:+.3f} | {t['ci_low']:+.3f} to {t['ci_high']:+.3f} | "
            f"{t['p']} | {s['trend_tmean']['per_decade']:+.3f} | {s['hot_days_early']} | {s['hot_days_recent']} |"
        )
    (DOCS / "data-summary.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
