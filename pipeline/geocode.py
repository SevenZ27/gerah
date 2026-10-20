"""Fill lat/lon in cities.csv using the Open-Meteo Geocoding API (one lookup per city).

Picks the candidate whose admin1 contains the province hint, preferring
administrative seats (PPLA*, PPLC) and then the largest population.
Raw responses are cached in pipeline/.cache/geocode/.
"""
from __future__ import annotations

import json
import time
from pathlib import Path

import pandas as pd

from http_util import get_json

HERE = Path(__file__).resolve().parent
CACHE = HERE / ".cache" / "geocode"
CITIES = HERE / "cities.csv"
URL = "https://geocoding-api.open-meteo.com/v1/search"

SEAT_RANK = {"PPLC": 0, "PPLA": 1, "PPLA2": 2, "PPLA3": 3, "PPL": 4, "PPLA4": 5}


def lookup(query: str) -> list[dict]:
    CACHE.mkdir(parents=True, exist_ok=True)
    f = CACHE / (query.replace(" ", "_").lower() + ".json")
    if f.exists():
        return json.loads(f.read_text(encoding="utf-8"))
    data = get_json(URL, {"name": query, "count": 20, "language": "en", "format": "json", "countryCode": "ID"})
    results = data.get("results", [])
    f.write_text(json.dumps(results, indent=1), encoding="utf-8")
    time.sleep(1.5)
    return results


def pick(results: list[dict], hint: str) -> dict | None:
    ok = [
        r for r in results
        if hint.lower() in (r.get("admin1") or "").lower() and r.get("feature_code") in SEAT_RANK
    ]
    if not ok:
        return None
    ok.sort(key=lambda r: (SEAT_RANK[r["feature_code"]], -(r.get("population") or 0)))
    return ok[0]


def main() -> None:
    df = pd.read_csv(CITIES, dtype=str, keep_default_na=False)
    for i, row in df.iterrows():
        chosen = None
        for q in row["geocode_query"].split("|"):
            chosen = pick(lookup(q), row["admin1_hint"])
            if chosen:
                break
        if not chosen:
            print(f"NOT FOUND {row['capital']} ({row['admin1_hint']})")
            continue
        df.at[i, "lat"] = f"{chosen['latitude']:.4f}"
        df.at[i, "lon"] = f"{chosen['longitude']:.4f}"
        df.at[i, "coord_source"] = "Open-Meteo Geocoding API (GeoNames id %s)" % chosen.get("id")
        name = f"{chosen['name']}; {chosen.get('admin2') or '-'}; {chosen.get('admin1')}; {chosen['feature_code']}"
        # GeoNames writes "Bangka–Belitung" with an en dash, keep the csv plain ascii
        df.at[i, "coord_name"] = name.replace("–", "-").replace("—", "-")
        print(f"{row['capital']:<16} {chosen['latitude']:>9.4f} {chosen['longitude']:>9.4f}  {df.at[i, 'coord_name']}")
    df.to_csv(CITIES, index=False, lineterminator="\n")


if __name__ == "__main__":
    main()
