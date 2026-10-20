"""Predeclared sensitivity diagnostics; none establishes causal attribution."""
import numpy as np
import pymannkendall as reference_mk
from scipy.stats import rankdata, theilslopes, false_discovery_control
from analysis import mann_kendall, pettitt


def evaluate_trend(values):
    y = np.asarray(values, dtype=float)
    result = mann_kendall(y)
    ref = reference_mk.original_test(y)
    scipy_sen = theilslopes(y)
    for actual, expected in [(result["s"], ref.s), (result["var_s"], ref.var_s),
                             (result["p"], ref.p), (result["slope"], ref.slope),
                             (result["slope"], scipy_sen.slope),
                             (result["ci_low"], scipy_sen.low_slope),
                             (result["ci_high"], scipy_sen.high_slope)]:
        if not np.isclose(actual, expected, atol=1e-12, rtol=1e-10):
            raise ValueError("Mann-Kendall/Sen reference mismatch")
    residual = y - result["slope"] * np.arange(len(y))
    ranks = rankdata(residual)
    lag1 = float(np.corrcoef(ranks[:-1], ranks[1:])[0, 1]) if np.std(ranks) else 0.0
    # Fixed lag choices are specified before results are inspected.
    with np.errstate(invalid="ignore", divide="ignore"):
        hr1 = reference_mk.hamed_rao_modification_test(y, lag=1)
        hr3 = reference_mk.hamed_rao_modification_test(y, lag=3)
    valid1 = bool(np.isfinite(hr1.p) and hr1.var_s > 0)
    valid3 = bool(np.isfinite(hr3.p) and hr3.var_s > 0)
    drop = int(np.argmax(np.abs(residual - np.median(residual))))
    keep = np.arange(len(y)) != drop
    return {
        "raw": result,
        "reference_agreement": True,
        "residual_rank_lag1": lag1,
        "hr_lag1_p": float(hr1.p) if valid1 else None,
        "hr_lag3_p": float(hr3.p) if valid3 else None,
        "hr_lag1_status": "valid" if valid1 else "unavailable_nonpositive_variance",
        "hr_lag3_status": "valid" if valid3 else "unavailable_nonpositive_variance",
        "hr_lag3_variance_factor": float(hr3.var_s / result["var_s"]),
        "largest_residual_year_removed_for_sensitivity_only": 1981 + drop,
        "slope_without_largest_residual_per_decade": float(theilslopes(y[keep], np.arange(len(y))[keep]).slope * 10),
        "slope_2000_2025_per_decade": float(theilslopes(y[19:]).slope * 10),
        "pettitt_raw": pettitt(y),
        "pettitt_detrended": pettitt(residual),
    }


def apply_families(summaries):
    report = {}
    for variable in ["tmax", "tmean", "hot_days"]:
        items = [s["validation"][variable] for s in summaries]
        methods = {"raw": [v["raw"]["p"] for v in items],
                   "hr_lag1": [v["hr_lag1_p"] for v in items],
                   "hr_lag3": [v["hr_lag3_p"] for v in items]}
        counts = {}
        for method, ps in methods.items():
            for correction in ["bh", "by"]:
                # Retain family size 38. Missing diagnostics are non-rejections,
                # not invented p-values; publish null for their adjusted result.
                adjusted = false_discovery_control([p if p is not None else 1.0 for p in ps], method=correction)
                key = f"{method}_{correction}_q"
                for v, p, q in zip(items, ps, adjusted):
                    v[key] = float(q) if p is not None else None
                counts[key] = {
                    "significant": int(sum(q < .05 for q in adjusted)),
                    "positive": int(sum(q < .05 and v["raw"]["slope"] > 0 for q, v in zip(adjusted, items))),
                    "unavailable": sum(p is None for p in ps),
                }
        for v in items:
            v["positive_supported_across_by_sensitivities"] = bool(v["raw"]["slope"] > 0 and
                all(v[f"{method}_by_q"] is not None and v[f"{method}_by_q"] < .05 for method in methods))
        counts["positive_supported_across_by_sensitivities"] = sum(v["positive_supported_across_by_sensitivities"] for v in items)
        report[variable] = counts
    return report
