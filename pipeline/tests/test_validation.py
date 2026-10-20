import sys
from pathlib import Path
import numpy as np
import pandas as pd
import pytest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from analysis import clean_fill, year_completeness

def test_non_finite_values_are_missing():
    assert np.isnan(clean_fill(np.array([np.inf, -np.inf, -999]))).all()
    dates = pd.date_range("2001-01-01", "2001-12-31")
    values = np.ones(365)
    values[0] = np.inf
    assert year_completeness(dates, values, 2001, 2001).iloc[0]["missing"] == 1

def test_duplicate_cannot_hide_missing_date():
    dates = pd.date_range("2001-01-01", "2001-12-31")
    dates = dates[:-1].append(pd.DatetimeIndex([dates[0]]))
    with pytest.raises(ValueError, match="unique"):
        year_completeness(dates, np.ones(365), 2001, 2001)
