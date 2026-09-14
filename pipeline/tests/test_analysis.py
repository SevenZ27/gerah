import sys
from pathlib import Path

import numpy as np
import pandas as pd
import pytest
from scipy.stats import kendalltau

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from analysis import (  # noqa: E402
    annual_summary,
    clean_fill,
    hot_days_per_year,
    mann_kendall,
    pettitt,
    sen_slope,
    window_mean,
    year_completeness,
)


def daily(first, last):
    return pd.date_range(f"{first}-01-01", f"{last}-12-31", freq="D")


# ------------------------------------------------------------ Sen's slope and Mann-Kendall

def test_sen_slope_recovers_known_linear_slope():
    x = np.arange(45)
    y = 26.0 + 0.03 * x
    assert sen_slope(y) == pytest.approx(0.03, abs=1e-12)


def test_sen_slope_ignores_single_outlier():
    y = 26.0 + 0.02 * np.arange(45)
    y[10] += 5.0  # one El Nino style spike
    assert sen_slope(y) == pytest.approx(0.02, abs=1e-9)
    # ordinary least squares gets pulled by the spike, Sen does not
    ols = np.polyfit(np.arange(45), y, 1)[0]
    assert abs(ols - 0.02) > abs(sen_slope(y) - 0.02)


def test_mann_kendall_perfect_increase():
    r = mann_kendall(np.arange(30, dtype=float))
    assert r["s"] == 30 * 29 // 2
    assert r["tau"] == pytest.approx(1.0)
    assert r["p"] < 1e-6
    assert r["significant"]
    assert r["slope"] == pytest.approx(1.0)
    assert r["ci_low"] <= 1.0 <= r["ci_high"]


def test_mann_kendall_constant_series_has_no_trend():
    r = mann_kendall(np.full(20, 27.5))
    assert r["s"] == 0
    assert r["p"] == pytest.approx(1.0)
    assert not r["significant"]


def test_mann_kendall_tau_matches_scipy_without_ties():
    rng = np.random.default_rng(7)
    y = rng.normal(0, 1, 45) + 0.02 * np.arange(45)
    r = mann_kendall(y)
    tau, _ = kendalltau(np.arange(45), y)
    assert r["tau"] == pytest.approx(tau, abs=1e-12)


def test_mann_kendall_noise_is_usually_not_significant():
    rng = np.random.default_rng(1)
    flagged = sum(mann_kendall(rng.normal(0, 1, 45))["significant"] for _ in range(400))
    # about 5% false positives expected
    assert 5 <= flagged <= 40


def test_sen_ci_contains_true_slope_for_noisy_trend():
    rng = np.random.default_rng(3)
    y = 0.03 * np.arange(45) + rng.normal(0, 0.15, 45)
    r = mann_kendall(y)
    assert r["ci_low"] < 0.03 < r["ci_high"]
    assert r["ci_low"] < r["slope"] < r["ci_high"]


def test_pettitt_finds_a_step():
    rng = np.random.default_rng(2)
    y = np.concatenate([np.full(13, 29.0), np.full(32, 26.5)]) + rng.normal(0, 0.2, 45)
    r = pettitt(y)
    assert r["index"] == 12  # last value before the break
    assert r["p"] < 0.001
    assert r["shift"] == pytest.approx(-2.5, abs=0.2)


def test_pettitt_on_noise_is_not_significant():
    rng = np.random.default_rng(4)
    assert pettitt(rng.normal(0, 1, 45))["p"] > 0.05


# ------------------------------------------------------------ hot days

def test_hot_days_out_of_base_known_answer():
    dates = daily(1981, 2013)
    tmax = np.zeros(len(dates))
    years = dates.year.to_numpy()
    # base years each have one constant value, 20.00, 20.01, ... 20.29
    for k, y in enumerate(range(1981, 2011)):
        tmax[years == y] = 20.0 + 0.01 * k
    tmax[years == 2011] = 35.0  # hotter than any base day: every day counts
    tmax[years == 2012] = 10.0  # colder than any base day: none count
    tmax[years == 2013] = 20.0  # equal to the base minimum: none count
    hd = hot_days_per_year(dates, tmax, 1981, 2013)
    assert hd[2011] == 365
    assert hd[2012] == 0 and hd[2013] == 0


def test_hot_days_leap_year_counts_feb_29():
    dates = daily(1981, 2012)
    tmax = np.full(len(dates), 25.0)
    tmax[dates.year == 2012] = 40.0
    hd = hot_days_per_year(dates, tmax, 1981, 2012)
    assert hd[2012] == 366


def test_hot_days_base_rate_is_close_to_ten_percent():
    rng = np.random.default_rng(11)
    dates = daily(1981, 2010)
    tmax = 30 + rng.normal(0, 1, len(dates))
    hd = hot_days_per_year(dates, tmax, 1981, 2010)
    mean_rate = np.mean(list(hd.values())) / 365
    assert 0.08 < mean_rate < 0.12


def test_hot_days_rise_with_warming():
    rng = np.random.default_rng(5)
    dates = daily(1981, 2025)
    t = (dates.year.to_numpy() - 1981).astype(float)
    tmax = 30 + 0.04 * t + rng.normal(0, 0.8, len(dates))
    hd = hot_days_per_year(dates, tmax, 1981, 2025)
    early = np.mean([hd[y] for y in range(1981, 1991)])
    late = np.mean([hd[y] for y in range(2016, 2026)])
    assert late > early


# ------------------------------------------------------------ cleaning and summaries

def test_clean_fill_turns_minus_999_into_nan():
    out = clean_fill(np.array([30.1, -999.0, 29.8, -999]))
    assert np.isnan(out[1]) and np.isnan(out[3])
    assert out[0] == 30.1


def test_year_completeness_finds_a_missing_year():
    dates = pd.date_range("1981-01-01", "1983-12-31", freq="D")
    dates = dates[dates.year != 1982]
    comp = year_completeness(dates, np.ones(len(dates)), 1981, 1983)
    row = comp.set_index("year").loc[1982]
    assert row["valid"] == 0 and row["missing"] == 365


def test_annual_summary_and_window_mean():
    dates = daily(2000, 2001)
    tmax = np.where(dates.year == 2000, 30.0, 32.0)
    s = annual_summary(dates, tmax, tmax - 5)
    assert s.loc[2000, "tmax_mean"] == 30 and s.loc[2001, "tmean_mean"] == 27
    assert window_mean(s.index.to_numpy(), s["tmax_mean"].to_numpy(), 2000, 2001) == 31
