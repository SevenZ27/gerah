from __future__ import annotations

import time

import requests

SESSION = requests.Session()
SESSION.headers["User-Agent"] = "gerah-student-project/1.0 (climate data portfolio, low volume)"


def get_json(url: str, params: dict, tries: int = 5, timeout: int = 120) -> dict:
    """GET with a simple backoff. Servers here are free public services, so be gentle."""
    last: Exception | None = None
    for attempt in range(tries):
        try:
            r = SESSION.get(url, params=params, timeout=timeout)
            if r.status_code == 429 or r.status_code >= 500:
                raise requests.HTTPError(f"HTTP {r.status_code}")
            r.raise_for_status()
            return r.json()
        except (requests.RequestException, ValueError) as e:
            last = e
            wait = 5 * (attempt + 1)
            print(f"  retry {attempt + 1}/{tries} after error: {e} (sleep {wait}s)")
            time.sleep(wait)
    raise RuntimeError(f"failed after {tries} tries: {url}") from last
