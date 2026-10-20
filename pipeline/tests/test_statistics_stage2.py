import json
import sys
from pathlib import Path
import numpy as np
import pandas as pd
import pytest
from scipy.stats import theilslopes
import pymannkendall as reference

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from analysis import hot_days_per_year, mann_kendall, pettitt, _bootstrap_windows, _window_stack
from reference_bootstrap import reference_hot_days, hf8
from raw_contract import unique_object, load_verified


@pytest.mark.parametrize("seed", [2, 11, 91])
def test_bootstrap_matches_independent_calendar_and_quantile_loops(seed):
    dates = pd.date_range("2000-01-01", "2004-12-31")
    values = np.round(np.random.default_rng(seed).normal(25, 2, len(dates)), 1)
    # Strong boundary signal would expose a held-out neighbour contribution.
    values[(dates.month == 12) & (dates.day >= 30) & (dates.year == 2001)] = 60
    actual = hot_days_per_year(dates, values, 2000, 2004, base=(2000, 2002))
    expected = reference_hot_days(dates, values, 2000, 2004, base=(2000, 2002))
    assert actual == expected


def test_type8_reference_with_ties_and_short_windows():
    for n in [3, 10, 148, 150]:
        values = np.random.default_rng(n).integers(0, 30, n)
        assert hf8(values) == pytest.approx(np.quantile(values, .9, method="median_unbiased"))


@pytest.mark.parametrize("values", [
    np.arange(45), np.repeat([1., 2., 3., 4., 5.], 9),
    np.random.default_rng(12).normal(size=45),
    np.r_[np.zeros(15), np.ones(30)],
])
def test_mk_ties_and_sen_ci_match_established_implementations(values):
    actual = mann_kendall(values)
    expected = reference.original_test(values)
    sen = theilslopes(values)
    assert actual["s"] == expected.s
    assert actual["var_s"] == pytest.approx(expected.var_s)
    assert actual["p"] == pytest.approx(expected.p, abs=1e-14)
    assert actual["slope"] == pytest.approx(sen.slope)
    assert actual["ci_low"] == sen.low_slope
    assert actual["ci_high"] == sen.high_slope


def test_pettitt_direction_symmetric():
    values = np.r_[np.zeros(15), np.ones(30)]
    up, down = pettitt(values), pettitt(-values)
    assert up["p"] == down["p"]
    assert up["index"] == down["index"]
    assert up["shift"] == -down["shift"]


def test_invalid_inputs_fail_instead_of_silently_counting():
    dates = pd.date_range("2000-01-01", "2003-12-31")
    values = np.ones(len(dates))
    with pytest.raises(ValueError):
        hot_days_per_year(dates[::-1], values, 2000, 2003, base=(2000, 2002))
    values[0] = np.nan
    with pytest.raises(ValueError):
        hot_days_per_year(dates, values, 2000, 2003, base=(2000, 2002))
    with pytest.raises(ValueError):
        mann_kendall([1, 2, np.inf])
    with pytest.raises(ValueError):
        json.loads('{"day":1,"day":2}', object_pairs_hook=unique_object)


def test_all_raw_snapshots_when_present():
    root = Path(__file__).resolve().parents[1]
    cache = root / ".cache/power"
    if not (cache / "manifest.json").exists():
        pytest.skip("raw snapshot not installed; run fetch or restore archive")
    cities = pd.read_csv(root / "cities.csv")
    for _, row in cities.iterrows():
        dates, maximum, mean, _ = load_verified(cache, row["slug"], row)
        assert len(dates) == 16436
        assert (mean <= maximum + .02).all()


def test_raw_integrity_rejects_tampering(tmp_path):
    (tmp_path / "example.json").write_text('{"changed":true}')
    (tmp_path / "example.provenance.json").write_text('{"sha256":"wrong"}')
    with pytest.raises(ValueError, match="hash mismatch"):
        load_verified(tmp_path, "example")


def test_mk_variance_known_value():
    # Explicit regression for the former 2*n+1 bug.
    assert mann_kendall(np.arange(45.0))["var_s"] == 10450.0


def test_held_out_year_absent_even_from_neighbouring_windows():
    matrix = np.repeat(np.arange(30, dtype=float)[:, None], 365, axis=1)
    old = _window_stack(matrix, np.arange(30))
    old[10] = old[20]
    assert np.sum(old == 10) == 6  # reproduces the historical boundary leakage
    corrected = _bootstrap_windows(matrix, 10, 20)
    assert not np.any(corrected == 10)
    assert np.all(matrix[10] == 10)  # raw input preserved
