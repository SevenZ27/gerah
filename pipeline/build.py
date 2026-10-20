"""Turn the cached NASA POWER responses into the static JSON files the site reads.

Run order: geocode.py (once), fetch_power.py, then this file.
Outputs public/data/cities.json, public/data/series/<slug>.json and docs/data-summary.md.
"""
from __future__ import annotations

import datetime as dt
import json
import math
import hashlib
import tempfile
import importlib.metadata
import platform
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
from raw_contract import load_verified
from statistical_validation import evaluate_trend, apply_families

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
    return load_verified(CACHE, slug)


def process_city(row: pd.Series) -> tuple[dict, dict, dict]:
    dates, tmax, tmean, raw = load_verified(CACHE, row["slug"], row)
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
            "p": float(mk["p"]),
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
        "suspicious_step": bool(cp["p"] < 0.05),
        "validation": {
            "tmax": evaluate_trend(ann["tmax_mean"].to_numpy()),
            "tmean": evaluate_trend(ann["tmean_mean"].to_numpy()),
            "hot_days": evaluate_trend(hot),
        },
    }
    check = {"slug": row["slug"], "days": len(dates), "nan_after_clean": fill_count, "worst_missing_year": worst,
             "api_version": raw["header"]["api"]["version"], "sources": raw["header"]["sources"],
             "tmax_fingerprint": hashlib.sha256(np.asarray(tmax, dtype="<f8").tobytes()).hexdigest()}
    return summary, series, check


def main() -> None:
    cities = pd.read_csv(HERE / "cities.csv", dtype={"lat": str, "lon": str})
    assert len(cities) == 38, f"expected 38 capitals, got {len(cities)}"
    assert cities["slug"].is_unique and cities["province"].is_unique
    assert cities[["lat", "lon", "capital_source", "coord_source"]].notna().all().all()

    (OUT / "series").mkdir(parents=True, exist_ok=True)
    summaries, checks, series_files = [], [], {}
    for _, row in cities.iterrows():
        s, series, c = process_city(row)
        series_files[row["slug"]] = series
        summaries.append(s)
        checks.append(c)
        print(f"{row['slug']:<15} Tmax {s['trend_tmax']['per_decade']:+.3f} C/dekade  p={s['trend_tmax']['p']:<8} "
              f"hari panas {s['hot_days_early']:5.1f} -> {s['hot_days_recent']:5.1f}")

    fp = pd.Series({c["slug"]: c["tmax_fingerprint"] for c in checks})
    shared = fp[fp.duplicated(keep=False)]
    shared_groups = [sorted(g.index.tolist()) for _, g in shared.groupby(shared)]

    all_anom = np.concatenate([np.abs(series_files[s["slug"]]["anomaly_tmax"]) for s in summaries])
    # 99th percentile instead of the max, so one odd city does not wash out the colours for the rest
    lock = math.ceil(float(np.percentile(all_anom, 99)) * 4) / 4
    ranked = sorted(summaries, key=lambda s: s["trend_tmax"]["per_decade"], reverse=True)
    for i, s in enumerate(ranked, 1):
        s["rank"] = i

    provenance = [json.loads((CACHE / f"{s['slug']}.provenance.json").read_text()) for s in summaries]
    accessed = max(p["retrieved_at_utc"][:10] for p in provenance)
    validation_summary = apply_families(summaries)
    validation = {"plan": "docs/STATISTICAL-PLAN.md", "families": validation_summary,
                  "cities": {s["slug"]: s.pop("validation") for s in summaries}}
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
        "shared_series_note": "Identical Tmax arrays by SHA-256; not proof of grid-cell identity",
        "time_standard": "LST",
        "snapshot_kind": "fresh retrieval, historical raw unavailable",
        "validation_summary": validation_summary,
    }
    payloads = {f"series/{slug}.json": json.dumps(s, separators=(",", ":"), allow_nan=False) for slug, s in series_files.items()}
    payloads["cities.json"] = json.dumps({"meta": meta, "cities": ranked}, indent=1, allow_nan=False)
    payloads["validation.json"] = json.dumps(validation, indent=1, allow_nan=False)
    payloads["provenance.json"] = json.dumps({"snapshot_kind": meta["snapshot_kind"], "cities": provenance}, indent=1, allow_nan=False)
    manifest = {
        "files": {name: hashlib.sha256(content.encode()).hexdigest() for name, content in sorted(payloads.items())},
        "raw_files": {p["slug"]: p["sha256"] for p in provenance},
        "code": {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(HERE.glob("*.py"))},
        "cities_csv_sha256": hashlib.sha256((HERE / "cities.csv").read_bytes()).hexdigest(),
        "requirements_lock_sha256": hashlib.sha256((HERE / "requirements.lock.txt").read_bytes()).hexdigest(),
        "analysis_plan_sha256": hashlib.sha256((DOCS / "STATISTICAL-PLAN.md").read_bytes()).hexdigest(),
        "python_version": platform.python_version(),
        "dependencies": {name: importlib.metadata.version(name) for name in ["numpy", "pandas", "scipy", "pymannkendall"]},
    }
    payloads["build-manifest.json"] = json.dumps(manifest, indent=1)
    # Compute and validate every city before replacing any published file.
    # Each file replacement is atomic; consumers should verify the manifest.
    with tempfile.TemporaryDirectory(dir=OUT.parent) as tmp:
        stage = Path(tmp)
        for name, content in payloads.items():
            path = stage / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(content, encoding="utf-8", newline="\n")
        for name in payloads:  # manifest deliberately promoted last
            (stage / name).replace(OUT / name)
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
        f"Of those, warming: {meta['n_significant_warming']}. Exploratory Pettitt flags (both directions; not proof of a data error): "
        f"{', '.join(meta['suspicious_step']) or 'none'}.",
        f"Identical Tmax arrays by SHA-256 (not grid-cell identification): {meta['shared_grid_cells'] or 'none'}.",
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
    (DOCS / "data-summary.md").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
