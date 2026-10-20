"""Pure functions for the Gerah pipeline: trend tests, hot days, annual summaries.

Kept free of I/O so they can be tested with synthetic data whose answer is known.
"""
from __future__ import annotations

import math

import numpy as np
import pandas as pd
from scipy.stats import norm, theilslopes

BASE_START, BASE_END = 1981, 2010
FILL_VALUE = -999.0


# ---------------------------------------------------------------- cleaning

def clean_fill(values: np.ndarray, fill: float = FILL_VALUE) -> np.ndarray:
    """POWER marks missing data with -999. Turn those (and anything below -900) into NaN."""
    out = np.asarray(values, dtype=float).copy()
    out[(out == fill) | (out < -900) | ~np.isfinite(out)] = np.nan
    return out


def year_completeness(dates: pd.DatetimeIndex, values: np.ndarray, first: int, last: int) -> pd.DataFrame:
    """Valid day count per year. A year that is absent from the index still shows up with 0 days."""
    if dates.has_duplicates or dates.hasnans:
        raise ValueError("dates must be unique and non-missing")
    if not dates.equals(dates.normalize()):
        raise ValueError("expected daily dates at midnight")
    if len(dates) != len(values):
        raise ValueError("dates and values must have equal length")
    s = pd.Series(np.where(np.isfinite(values), values, np.nan), index=dates)
    rows = []
    for y in range(first, last + 1):
        expected = 366 if _is_leap(y) else 365
        chunk = s[s.index.year == y]
        valid = int(chunk.notna().sum())
        rows.append({"year": y, "expected": expected, "valid": valid, "missing": expected - valid})
    return pd.DataFrame(rows)


def _is_leap(y: int) -> bool:
    return y % 4 == 0 and (y % 100 != 0 or y % 400 == 0)


# ---------------------------------------------------------------- trend

def sen_slope(y: np.ndarray, x: np.ndarray | None = None) -> float:
    """Theil-Sen estimator: median of all pairwise slopes."""
    y = np.asarray(y, dtype=float)
    x = np.arange(len(y), dtype=float) if x is None else np.asarray(x, dtype=float)
    if y.ndim != 1 or x.ndim != 1 or len(y) < 2 or len(x) != len(y) or not np.isfinite(y).all() or not np.isfinite(x).all() or np.any(np.diff(x) <= 0):
        raise ValueError("need finite paired values and strictly increasing times")
    i, j = np.triu_indices(len(y), k=1)
    return float(np.median((y[j] - y[i]) / (x[j] - x[i])))


def mann_kendall(y: np.ndarray, alpha: float = 0.05) -> dict:
    """Two-sided Mann-Kendall test with tie correction (normal approximation).

    Also returns the discrete-rank Sen confidence interval from SciPy.
    This interval assumes independent residuals.
    """
    y = np.asarray(y, dtype=float)
    if not 0 < alpha < 1:
        raise ValueError("alpha must be between zero and one")
    n = len(y)
    if y.ndim != 1 or n < 3 or not np.isfinite(y).all():
        raise ValueError("need at least 3 finite values in one dimension")
    i, j = np.triu_indices(n, k=1)
    s = int(np.sign(y[j] - y[i]).sum())

    _, counts = np.unique(y, return_counts=True)
    ties = counts[counts > 1]
    var_s = (n * (n - 1) * (2 * n + 5) - np.sum(ties * (ties - 1) * (2 * ties + 5))) / 18.0

    if s > 0:
        z = (s - 1) / math.sqrt(var_s)
    elif s < 0:
        z = (s + 1) / math.sqrt(var_s)
    else:
        z = 0.0
    p = float(2 * norm.sf(abs(z)))
    tau = s / (n * (n - 1) / 2)

    slopes = np.sort((y[j] - y[i]) / (j - i).astype(float))
    # Discrete rank endpoints from the established SciPy implementation.
    # Conditional on independent residuals; not an autocorrelation-adjusted CI.
    ci = theilslopes(y, alpha=1 - alpha)
    ci_low, ci_high = float(ci.low_slope), float(ci.high_slope)

    return {
        "n": n,
        "s": s,
        "var_s": float(var_s),
        "z": float(z),
        "p": p,
        "tau": float(tau),
        "slope": float(np.median(slopes)),
        "ci_low": ci_low,
        "ci_high": ci_high,
        "significant": bool(p < alpha),
    }


def pettitt(y: np.ndarray) -> dict:
    """Pettitt change-point test. Returns the index of the last value before the break.

    Exploratory diagnostic only: a trend can also trigger this test. It cannot
    attribute a change to climate or to the data assimilation process.
    """
    y = np.asarray(y, dtype=float)
    if y.ndim != 1 or len(y) < 3 or not np.isfinite(y).all():
        raise ValueError("need at least 3 finite values in one dimension")
    n = len(y)
    sign = np.sign(y[None, :] - y[:, None])  # sign[i, j] = sign(y_j - y_i)
    u = np.array([sign[: t + 1, t + 1:].sum() for t in range(n - 1)])
    t = int(np.argmax(np.abs(u)))
    k = float(np.abs(u[t]))
    p = float(min(1.0, 2 * math.exp(-6 * k**2 / (n**3 + n**2))))
    shift = float(np.mean(y[t + 1:]) - np.mean(y[: t + 1]))
    return {"index": t, "k": k, "p": p, "shift": shift}


# ---------------------------------------------------------------- hot days (TX90p style)

def _noleap_matrix(dates: pd.DatetimeIndex, values: np.ndarray, years: list[int]) -> np.ndarray:
    """years x 365 matrix, Feb 29 dropped. Missing days stay NaN."""
    s = pd.Series(values, index=dates)
    s = s[~((s.index.month == 2) & (s.index.day == 29))]
    mat = np.full((len(years), 365), np.nan)
    for k, y in enumerate(years):
        chunk = s[s.index.year == y].to_numpy()
        if len(chunk) == 365:
            mat[k] = chunk
        elif len(chunk):
            doy = _noleap_doy(s[s.index.year == y].index)
            mat[k, doy] = chunk
    return mat


def _noleap_doy(idx: pd.DatetimeIndex) -> np.ndarray:
    """0-based day of year on a 365-day calendar. Feb 29 maps onto Feb 28."""
    doy = idx.dayofyear.to_numpy() - 1
    leap = np.array([_is_leap(y) for y in idx.year])
    after_feb28 = leap & (doy >= 59)
    return np.where(after_feb28, doy - 1, doy)


def _window_stack(mat: np.ndarray, rows: np.ndarray, half: int = 2) -> np.ndarray:
    """For each selected year row and calendar day, the 2*half+1 values centred on that day.

    The series is treated as continuous across New Year, so Jan 1 also sees Dec 30-31
    of the previous year (NaN if that year is outside the matrix).
    """
    flat = np.concatenate([np.full(half, np.nan), mat.ravel(), np.full(half, np.nan)])
    offsets = np.arange(-half, half + 1)
    days = np.arange(365)
    idx = (rows[:, None, None] * 365 + days[None, :, None] + offsets[None, None, :]) + half
    return flat[idx]  # shape: rows x 365 x window


def _thresholds(stack: np.ndarray, q: float) -> np.ndarray:
    """Per calendar day percentile over (years x window). Median-unbiased estimator (Hyndman-Fan type 8)."""
    moved = np.moveaxis(stack, 1, 0).reshape(365, -1)
    has_nan = np.isnan(moved).any(axis=1)
    out = np.empty(365)
    # np.nanpercentile over a 2D array is very slow, so only use it where needed
    if (~has_nan).any():
        out[~has_nan] = np.percentile(moved[~has_nan], q, axis=1, method="median_unbiased")
    for r in np.where(has_nan)[0]:
        row = moved[r][~np.isnan(moved[r])]
        out[r] = np.percentile(row, q, method="median_unbiased") if row.size else np.nan
    return out


def _bootstrap_windows(base_matrix: np.ndarray, held_out: int, donor: int) -> np.ndarray:
    if held_out == donor:
        raise ValueError("held-out year cannot be its own donor")
    resampled = base_matrix.copy()
    resampled[held_out] = resampled[donor]
    return _window_stack(resampled, np.arange(len(resampled)))


def hot_days_per_year(
    dates: pd.DatetimeIndex,
    tmax: np.ndarray,
    first: int,
    last: int,
    base: tuple[int, int] = (BASE_START, BASE_END),
    q: float = 90.0,
    bootstrap: bool = True,
) -> dict[int, float]:
    """Count days per year where tmax is above the calendar-day 90th percentile of the base period.

    Thresholds use a 5-day window centred on each day. Years inside the base period
    use the bootstrap from Zhang et al. (2005): the year being counted is swapped out
    for each other base year in turn and the counts are averaged. Without that, base
    years look artificially cooler than years outside it.
    """
    years = list(range(first, last + 1))
    if not (first <= base[0] < base[1] <= last) or not 0 < q < 100:
        raise ValueError("invalid baseline or percentile")
    expected = pd.date_range(f"{first}-01-01", f"{last}-12-31")
    if not dates.equals(expected) or len(tmax) != len(dates) or not np.isfinite(tmax).all():
        raise ValueError("hot-day input must be complete, ordered, finite daily data")
    mat = _noleap_matrix(dates, tmax, years)
    base_rows = np.array([years.index(y) for y in range(base[0], base[1] + 1)])

    # only base-period days feed the thresholds, so the window does not leak into 2011
    stack = _window_stack(mat[base_rows], np.arange(len(base_rows)))  # base_years x 365 x 5
    thr_full = _thresholds(stack, q)

    s = pd.Series(tmax, index=dates)
    doy_all = _noleap_doy(s.index)
    year_all = s.index.year.to_numpy()
    vals = s.to_numpy()

    out: dict[int, float] = {}
    for y in years:
        m = year_all == y
        v, d = vals[m], doy_all[m]
        if not (base[0] <= y <= base[1]) or not bootstrap:
            out[y] = float(np.sum(v > thr_full[d]))
            continue
        k = int(np.where(base_rows == years.index(y))[0][0])
        counts = []
        for other in range(len(base_rows)):
            if other == k:
                continue
            # Replace raw year FIRST, then rebuild windows. Replacing a prebuilt
            # window row leaves held-out values in neighbouring New Year windows.
            sub = _bootstrap_windows(mat[base_rows], k, other)
            thr = _thresholds(sub, q)
            counts.append(np.sum(v > thr[d]))
        out[y] = float(np.mean(counts))
    return out


# ---------------------------------------------------------------- annual summary

def annual_summary(dates: pd.DatetimeIndex, tmax: np.ndarray, tmean: np.ndarray) -> pd.DataFrame:
    df = pd.DataFrame({"tmax": tmax, "tmean": tmean}, index=dates)
    g = df.groupby(df.index.year)
    return pd.DataFrame({
        "tmax_mean": g["tmax"].mean(),
        "tmean_mean": g["tmean"].mean(),
        "tmax_highest": g["tmax"].max(),
    })


def window_mean(years: np.ndarray, values: np.ndarray, start: int, end: int) -> float:
    years = np.asarray(years)
    m = (years >= start) & (years <= end)
    return float(np.mean(np.asarray(values, dtype=float)[m]))
