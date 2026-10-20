"""Slow independent implementation of Gerah's documented calendar convention.

No use of analysis._window_stack/_thresholds/hot_days_per_year.
Not an implementation-equivalence claim for all Climdex/xclim calendars.
"""
import calendar
import math
import numpy as np


def hf8(values, probability=.9):
    ordered = sorted(values)
    h = (len(ordered) + 1 / 3) * probability + 1 / 3
    j = math.floor(h)
    if j <= 0:
        return ordered[0]
    if j >= len(ordered):
        return ordered[-1]
    return ordered[j-1] + (h-j) * (ordered[j] - ordered[j-1])


def thresholds(year_values):
    flat = [v for year in year_values for v in year]
    result = []
    for day in range(365):
        pool = []
        for year in range(len(year_values)):
            for offset in [-2, -1, 0, 1, 2]:
                position = year * 365 + day + offset
                if 0 <= position < len(flat):
                    pool.append(flat[position])
        result.append(hf8(pool))
    return result


def reference_hot_days(dates, values, first, last, base=(1981, 2010)):
    daily = {year: [] for year in range(first, last+1)}
    for date, value in zip(dates, values):
        if date.month == 2 and date.day == 29:
            day = 58
        else:
            day = date.dayofyear - 1 - int(calendar.isleap(date.year) and date.month > 2)
        daily[date.year].append((day, float(value), (date.month, date.day) != (2, 29)))
    source = [[v for _, v, keep in daily[y] if keep] for y in range(base[0], base[1]+1)]
    original = thresholds(source)
    results = {}
    for y in range(first, last+1):
        if base[0] <= y <= base[1]:
            counts = []
            for donor in range(len(source)):
                if donor == y-base[0]:
                    continue
                replaced = [list(row) for row in source]
                replaced[y-base[0]] = list(source[donor])
                threshold = thresholds(replaced)
                counts.append(sum(value > threshold[d] for d, value, _ in daily[y]))
            results[y] = float(np.mean(counts))
        else:
            results[y] = float(sum(value > original[d] for d, value, _ in daily[y]))
    return results
