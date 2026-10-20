"""Validate rebuilt exports, reference bootstrap, and separate source/method changes."""
import argparse
import hashlib
import json
from pathlib import Path
import numpy as np
import pandas as pd
from analysis import annual_summary, hot_days_per_year
from raw_contract import load_verified
from reference_bootstrap import reference_hot_days
from reference_legacy import hot_days_per_year as legacy_hot_days
from reference_legacy import mann_kendall as legacy_mk

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", type=Path, required=True)
    args = parser.parse_args()
    data = ROOT / "public/data"
    manifest = json.loads((data / "build-manifest.json").read_text())
    for name, digest in manifest["files"].items():
        assert hashlib.sha256((data / name).read_bytes()).hexdigest() == digest, name
    old_cities = {c["slug"]: c for c in json.loads((args.baseline / "cities.json").read_text())["cities"]}
    new_cities = json.loads((data / "cities.json").read_text())["cities"]
    comparison = []
    for city in new_cities:
        slug = city["slug"]
        dates, maximum, mean, raw = load_verified(ROOT / "pipeline/.cache/power", slug)
        annual = annual_summary(dates, maximum, mean)
        np.testing.assert_allclose(annual.tmax_mean, [np.mean(maximum[dates.year == y]) for y in range(1981, 2026)], rtol=0, atol=1e-12)
        old_algorithm = legacy_hot_days(dates, maximum, 1981, 2025)
        new_algorithm = hot_days_per_year(dates, maximum, 1981, 2025)
        old_series = json.loads((args.baseline / f"series/{slug}.json").read_text())
        new_series = json.loads((data / f"series/{slug}.json").read_text())
        for key in ["tmax_mean", "tmean_mean", "tmax_highest"]:
            # Export contract uses Python round(float), which can differ from
            # np.round by .01 at binary floating point halfway cases.
            np.testing.assert_allclose(new_series[key], [round(float(v), 2) for v in annual[key]], atol=1e-10)
        np.testing.assert_allclose(new_series["hot_days"], [round(new_algorithm[y], 1) for y in range(1981, 2026)], atol=1e-10)
        old_hot = np.array(list(old_algorithm.values()))
        new_hot = np.array(list(new_algorithm.values()))
        comparison.append({
            "slug": slug, "days": len(dates),
            "source_max_annual_tmax_change_vs_historical_rounded": float(np.max(np.abs(np.array([round(float(v), 2) for v in annual.tmax_mean])-old_series["tmax_mean"]))),
            "source_max_hot_days_change_legacy_algorithm_rounded": float(np.max(np.abs(np.array([round(float(v), 1) for v in old_hot])-old_series["hot_days"]))),
            "bootstrap_max_absolute_days_change_unrounded": float(np.max(np.abs(new_hot-old_hot))),
            "bootstrap_years_changed": int(np.sum(np.abs(new_hot-old_hot) > 1e-12)),
            "bootstrap_nonbaseline_max_change": float(np.max(np.abs(new_hot[30:]-old_hot[30:]))),
            "legacy_mk_tmax_p_on_new_raw": legacy_mk(annual.tmax_mean.to_numpy())["p"],
            "corrected_mk_tmax_p": city["trend_tmax"]["p"],
        })
        print(slug, "validated", flush=True)
    dates, maximum, _, _ = load_verified(ROOT / "pipeline/.cache/power", "jakarta")
    fast = hot_days_per_year(dates, maximum, 1981, 2025)
    independent = reference_hot_days(dates, maximum, 1981, 2025)
    assert fast == independent, "independent full-period Jakarta bootstrap mismatch"
    report = {
        "scope": "38 city locations, 1981-2025; snapshot refresh not recovered historical raw",
        "city_days": sum(c["days"] for c in comparison),
        "temperature_values": 2 * sum(c["days"] for c in comparison),
        "export_hashes_verified": len(manifest["files"]),
        "all_38_export_arrays_match_raw_recomputation": True,
        "independent_jakarta_bootstrap_all_45_years_equal": True,
        "max_annual_tmax_source_change": max(c["source_max_annual_tmax_change_vs_historical_rounded"] for c in comparison),
        "max_hot_days_source_change_legacy": max(c["source_max_hot_days_change_legacy_algorithm_rounded"] for c in comparison),
        "max_bootstrap_change_days": max(c["bootstrap_max_absolute_days_change_unrounded"] for c in comparison),
        "cities": comparison,
    }
    (ROOT / "docs/validation-evidence.json").write_text(json.dumps(report, indent=2, allow_nan=False), encoding="utf-8")
    print(json.dumps({k:v for k,v in report.items() if k != "cities"}, indent=2))


if __name__ == "__main__":
    main()
