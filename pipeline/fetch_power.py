"""Download daily T2M_MAX and T2M from NASA POWER for every city in cities.csv.

One request per city covers 1981-01-01 to 2025-12-31. Raw JSON goes to
pipeline/.cache/power/<slug>.json and is reused on the next run.
"""
from __future__ import annotations

import json
import time
import hashlib
import datetime as dt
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
    params = {
        "parameters": PARAMS,
        "community": "RE",
        "longitude": f"{lon:.4f}",
        "latitude": f"{lat:.4f}",
        "start": START,
        "end": END,
        "format": "JSON",
        "time-standard": "LST",
    }
    provenance = f.with_suffix(".provenance.json")
    if f.exists():
        if not provenance.exists():
            raise ValueError(f"{slug}: unversioned cache; archive it before refreshing")
        record = json.loads(provenance.read_text())
        if record["query"] != params or record["sha256"] != hashlib.sha256(f.read_bytes()).hexdigest():
            raise ValueError(f"{slug}: cache query/hash mismatch")
        return f
    data = get_json(URL, params)
    payload = json.dumps(data, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()
    if set(data["properties"]["parameter"]) != {"T2M", "T2M_MAX"}:
        raise ValueError(f"{slug}: unexpected parameters")
    tmp = f.with_suffix(".tmp")
    tmp.write_bytes(payload)
    record = {
        "slug": slug, "endpoint": URL, "query": params,
        "retrieved_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
        "sha256": hashlib.sha256(payload).hexdigest(),
        "representation": "canonical JSON response, not original HTTP bytes",
        "status": "fresh retrieval; historical raw snapshot not recovered",
        "response_header": data["header"],
        "response_geometry": data["geometry"],
        "response_parameters": data["parameters"],
    }
    provenance.write_text(json.dumps(record, indent=2), encoding="utf-8")
    tmp.replace(f)
    time.sleep(1.5)
    return f


def main() -> None:
    cities = pd.read_csv(HERE / "cities.csv")
    for row in cities.itertuples():
        t0 = time.time()
        f = fetch_city(row.slug, row.lat, row.lon)
        print(f"{row.slug:<16} {f.stat().st_size / 1e6:5.2f} MB  {time.time() - t0:4.1f}s")
    records = [json.loads((CACHE / f"{s}.provenance.json").read_text()) for s in cities.slug]
    (CACHE / "manifest.json").write_text(json.dumps({"snapshot_kind": "refresh", "cities": records}, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
