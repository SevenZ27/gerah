"""Download daily T2M_MAX and T2M from NASA POWER for every city in cities.csv.

One request per city covers 1981-01-01 to 2025-12-31. Raw JSON goes to
pipeline/.cache/power/<slug>.json and is reused on the next run.
"""
from __future__ import annotations

import json
import time
from pathlib import Path

import pandas as pd

from http_util import get_json

HERE = Path(__file__).resolve().parent
CACHE = HERE / ".cache" / "power"
URL = "https://power.larc.nasa.gov/api/temporal/daily/point"
PARAMS = "T2M_MAX,T2M"
START, END = "19810101", "20251231"


def fetch_city(slug: str, lat: float, lon: float) -> Path:
    CACHE.mkdir(parents=True, exist_ok=True)
    f = CACHE / f"{slug}.json"
    if f.exists():
        return f
    data = get_json(URL, {
        "parameters": PARAMS,
        "community": "RE",
        "longitude": f"{lon:.4f}",
        "latitude": f"{lat:.4f}",
        "start": START,
        "end": END,
        "format": "JSON",
    })
    f.write_text(json.dumps(data), encoding="utf-8")
    time.sleep(1.5)
    return f


def main() -> None:
    cities = pd.read_csv(HERE / "cities.csv")
    for row in cities.itertuples():
        t0 = time.time()
        f = fetch_city(row.slug, row.lat, row.lon)
        print(f"{row.slug:<16} {f.stat().st_size / 1e6:5.2f} MB  {time.time() - t0:4.1f}s")


if __name__ == "__main__":
    main()
