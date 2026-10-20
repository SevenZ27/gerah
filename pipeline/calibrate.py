"""Seeded finite-sample stress test, not a guarantee of nominal error control."""
import json
from pathlib import Path
import numpy as np
import pymannkendall as mk
from analysis import mann_kendall


def main():
    rng = np.random.default_rng(20261020)
    results = []
    for rho in [0.0, 0.7]:
        counts = {"raw": 0, "hr3": 0, "hr3_unavailable": 0}
        for _ in range(400):
            noise = rng.normal(size=245)
            y = np.zeros(245)
            for i in range(1, 245):
                y[i] = rho*y[i-1] + noise[i]
            y = y[-45:]
            counts["raw"] += int(mann_kendall(y)["p"] < .05)
            with np.errstate(invalid="ignore", divide="ignore"):
                hr = mk.hamed_rao_modification_test(y, lag=3)
            if not np.isfinite(hr.p) or hr.var_s <= 0:
                counts["hr3_unavailable"] += 1
            else:
                counts["hr3"] += int(hr.p < .05)
        results.append({"rho": rho, "n_years": 45, "replicates": 400, **counts})
    output = {"seed": 20261020, "null": "stationary Gaussian AR(1), no trend; 200-point burn-in",
              "caution": "Finite-sample stress test only. HR correction does not guarantee calibrated p-values for all processes.",
              "results": results}
    (Path(__file__).resolve().parents[1] / "docs/calibration-evidence.json").write_text(json.dumps(output, indent=2), encoding="utf-8")
    print(json.dumps(output, indent=2))


if __name__ == "__main__":
    main()
