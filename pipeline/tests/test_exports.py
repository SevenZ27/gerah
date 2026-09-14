"""Checks on the committed outputs, so CI can run without the raw cache."""
import json
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "public" / "data"
YEARS = list(range(1981, 2026))


def test_cities_csv_has_38_capitals_with_sources():
    df = pd.read_csv(ROOT / "pipeline" / "cities.csv")
    assert len(df) == 38
    assert df["province"].is_unique
    assert df["capital_source"].str.startswith("https://").all()
    assert df["coord_source"].notna().all()
    assert df["lat"].between(-11.5, 6.5).all() and df["lon"].between(94, 141.5).all()


def test_every_city_has_a_complete_series():
    cities = json.loads((DATA / "cities.json").read_text(encoding="utf-8"))["cities"]
    assert len(cities) == 38
    for c in cities:
        s = json.loads((DATA / "series" / f"{c['slug']}.json").read_text(encoding="utf-8"))
        assert s["years"] == YEARS, c["slug"]
        for key in ("tmax_mean", "tmean_mean", "tmax_highest", "hot_days", "anomaly_tmax"):
            assert len(s[key]) == len(YEARS), (c["slug"], key)
            assert all(v is not None and -50 < v < 400 for v in s[key]), (c["slug"], key)


def test_ranking_is_sorted_by_tmax_trend():
    cities = json.loads((DATA / "cities.json").read_text(encoding="utf-8"))["cities"]
    slopes = [c["trend_tmax"]["per_decade"] for c in cities]
    assert slopes == sorted(slopes, reverse=True)
    assert [c["rank"] for c in cities] == list(range(1, 39))
