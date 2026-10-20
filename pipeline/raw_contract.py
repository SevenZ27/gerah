"""Strict checks for canonical NASA daily responses and their retrieval records."""
import hashlib
import json
import numpy as np
import pandas as pd


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate JSON key: {key}")
        result[key] = value
    return result


def load_verified(cache, slug, row=None):
    path = cache / f"{slug}.json"
    record = json.loads(path.with_suffix(".provenance.json").read_text())
    if record["sha256"] != hashlib.sha256(path.read_bytes()).hexdigest():
        raise ValueError(f"{slug}: raw hash mismatch")
    raw = json.loads(path.read_text(), object_pairs_hook=unique_object)
    header, query = raw["header"], record["query"]
    if query["start"] != "19810101" or query["end"] != "20251231" or query["time-standard"] != "LST":
        raise ValueError("unexpected request period/time standard")
    if header["start"] != query["start"] or header["end"] != query["end"] or header["time_standard"] != "LST":
        raise ValueError("response period/time standard mismatch")
    if "MERRA2" not in header["sources"]:
        raise ValueError("unexpected source")
    lon, lat, elevation = raw["geometry"]["coordinates"]
    if not np.isfinite([lon, lat, elevation]).all() or abs(lon-float(query["longitude"])) > 0.001 or abs(lat-float(query["latitude"])) > 0.001:
        raise ValueError("response coordinates differ from query")
    if row is not None:
        if f"{float(row['lat']):.4f}" != query["latitude"] or f"{float(row['lon']):.4f}" != query["longitude"]:
            raise ValueError("catalog coordinates differ from snapshot query")
    dates = pd.date_range("1981-01-01", "2025-12-31")
    keys = dates.strftime("%Y%m%d").tolist()
    parameters = raw["properties"]["parameter"]
    if set(parameters) != {"T2M", "T2M_MAX"}:
        raise ValueError("unexpected parameter set")
    arrays = {}
    for name in ["T2M_MAX", "T2M"]:
        if raw["parameters"][name]["units"] != "C" or sorted(parameters[name]) != keys:
            raise ValueError(f"{name}: units or calendar mismatch")
        values = np.asarray([parameters[name][key] for key in keys], dtype=float)
        if not np.isfinite(values).all() or np.any((values < -90) | (values > 65)):
            raise ValueError(f"{name}: missing or implausible temperature")
        arrays[name] = values
    if np.any(arrays["T2M"] > arrays["T2M_MAX"] + 0.02):
        raise ValueError("daily mean exceeds daily maximum")
    return dates, arrays["T2M_MAX"], arrays["T2M"], raw
