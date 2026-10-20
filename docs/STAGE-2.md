# Stage 2: raw data and statistical validation

Completed locally on 20 October 2026. This report records the refreshed data, numerical corrections, tests, and remaining inferential limits. Production has not been deployed in this stage.

## Raw data recovery

The original NASA POWER v2.9.7 raw responses were not found in the checked project, backup, and download locations. A **new v2.10.0 snapshot** was retrieved instead; it must not be represented as the recovered original.

The snapshot covers 38 provincial-capital coordinates from 1981 through 2025: **624,568 location-days and 1,249,136 daily temperature values**, with complete calendars and no imputation. Parameters are T2M_MAX and T2M in degrees Celsius, explicitly using local solar time (LST). Request parameters, retrieval times, response headers, coordinates, and SHA-256 hashes are retained. The archived responses are canonical JSON, not byte-for-byte HTTP response bodies.

Validation rejects duplicate JSON keys, missing dates, mismatched coordinates or units, invalid time standards, nonfinite or implausible values, and mean temperatures above daily maxima. Echoed request coordinates are not actual grid-cell identifiers. No identical Tmax arrays were found; that does not establish independent grid cells.

The snapshot archive is saved outside the repository at:

`../DRAFT/Gerah-Stage2-2026-10-20/gerah-power-1981-2025-refresh-2026-10-20.zip`

Its SHA-256 is `46226f0070e94da814d8315a630072578ad0c54ba0b133f5bafc2139414114ab`. ZIP integrity and all 38 response hashes were checked. It includes historical annual exports for comparison. See [archive metadata](snapshot-archive.json), [public provenance](../public/data/provenance.json), and [NASA's daily API documentation](https://power.larc.nasa.gov/docs/services/api/temporal/daily/).

## Numerical corrections

**Bootstrap boundary leakage.** The previous implementation replaced a row after five-day windows had already been constructed. Six held-out-year values remained in neighbouring New Year windows. Replacement now happens in the raw baseline-year matrix, before reconstructing windows. A regression test confirms removal of the sentinel values and preservation of the input. This ordering follows the replacement-before-percentile principle in [xclim's bootstrap implementation](https://xclim.readthedocs.io/en/stable/_modules/xclim/core/bootstrapping.html); it does not imply complete equivalence with xclim.

The existing calendar convention remains explicit: a 365-day threshold calendar, February 29 mapped to the February 28 threshold, partial windows at baseline boundaries, Hyndman–Fan type 8 quantiles, and strict exceedance. Outputs are TX90p-style **day counts**, not the standard percentage index. Baseline bootstrap averages can be fractional.

All 38 locations were recomputed using both old and corrected algorithms on the same new raw data. The largest annual difference is **0.8965517241 days in Palembang**. Nonbaseline counts are unchanged. A separate slow implementation, with loop-based calendar pooling and an independently written type 8 quantile calculation, matches all 45 Jakarta years exactly.

**Mann–Kendall variance.** The previous formula incorrectly used `2n+1` and `2t+1`; it now uses `2n+5` and `2t+5`, including tie correction. For 45 untied observations, the variance is 10,450 rather than 10,010. Score, variance, p-value, and slope are tested against [pyMannKendall](https://github.com/mmhs013/pyMannKendall). A survival-function calculation avoids cancellation in small p-values. Reported Kendall tau is tau-a.

**Sen confidence intervals.** Custom interpolated endpoints were replaced with [SciPy's discrete rank-based endpoints](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.theilslopes.html). The slope is independently calculated from pairwise medians and cross-checked. The interval itself is delegated to SciPy and assumes independent residuals; it is not an autocorrelation-adjusted interval.

The old implementation remains in `pipeline/reference_legacy.py` only for historical comparisons. It intentionally contains the old defects and is not used to generate production analysis.

## Source changes versus method changes

Using the legacy algorithm on the refreshed raw data reproduces the compared historical **rounded annual Tmax and hot-day exports**, with maximum differences of zero. The bootstrap changes can therefore be isolated from source refresh at that exported precision. This does not prove historical and current raw responses are identical, and no such claim is made for every other variable.

All 38 current annual and hot-day arrays match recomputation from the verified raw snapshot. Details are in [validation evidence](validation-evidence.json).

## Statistical interpretation

The [analysis plan](STATISTICAL-PLAN.md) specifies fixed lag-1 and lag-3 Hamed–Rao sensitivity checks, residual diagnostics, slope sensitivity, and separate 38-test families for Tmax, Tmean, and hot days. BH and BY corrections use full-precision p-values.

For positive Tmax trends at the 0.05 threshold:

| Analysis | Locations meeting the threshold |
| --- | ---: |
| Uncorrected Mann–Kendall | 18 |
| Mann–Kendall with BH | 14 |
| Mann–Kendall with BY | 10 |
| Hamed–Rao lag 3 with BY | 14, with 2 unavailable diagnostics |

Ten positive Tmax trends meet the threshold across raw/BY, lag-1/BY, and lag-3/BY sensitivity results. This is agreement among specified analyses, not proof of a true effect or causal attribution.

Lag-3 corrections yield invalid negative variance estimates for nine location-variable combinations: two Tmax, three Tmean, and four hot-day series. These remain **unavailable**, not significant or nonsignificant. Internally, unavailable tests receive a conservative value of one solely to retain each 38-test correction family; published adjusted values stay null. Per-location details are in [validation.json](../public/data/validation.json).

The seeded calibration experiment uses 400 null simulations per scenario, 45 annual observations, Gaussian AR(1) noise, and a 200-step burn-in. With independent noise, raw MK rejects 25/400 (6.25%) and lag-3 Hamed–Rao rejects 27/400 (6.75%). With strong autocorrelation, rho = 0.7, the rates rise to **152/400 (38%) and 75/400 (18.75%)**, respectively. These are finite-simulation estimates, not exact theoretical rates.

Consequently, Hamed–Rao improves this stress-test result but does **not** reliably restore the nominal 5% false-positive rate. Multiple-testing corrections cannot repair invalid individual p-values. Inference remains exploratory, and the app explains that limit. See [calibration evidence](calibration-evidence.json).

Pettitt screening flags 16 Tmax series in either direction. A flag can also reflect gradual change; it does not identify corrupted data, a discontinuity's cause, or a reason to delete a location. Neither these diagnostics nor the reanalysis data establish street-level exposure or station-validated citywide temperature.

## Verification

- 35 Python tests passed, including bootstrap leakage, independent references, ties, invalid inputs, and raw-data contracts.
- 20 frontend tests passed; TypeScript compilation and lint passed.
- 20 Playwright tests passed across desktop and mobile, including loading/retry recovery and audio failure recovery.
- All 41 exported numerical/provenance files reproduce byte for byte across repeated builds from unchanged raw inputs. The manifest separately records code, dependency, input, and output hashes.
- Archive CRC and all 38 raw response hashes were verified.

Browser verification on this Windows machine explicitly annotated only the narrowly identified Kaspersky-injected request through the existing test opt-in. Other unexpected external requests still fail the check; antivirus settings were not changed.

Build validates all computed results before promoting exports, then atomically replaces each file and writes the manifest last. This is not a transactional replacement of the whole directory; do not serve a partially running build as a release.

## Reproduce

Use Python 3.12.14 in an isolated environment:

```powershell
python -m venv .venv
.\.venv\Scripts\python -m pip install -r pipeline/requirements.lock.txt
```

Verify the archive hash, then extract it into a separate folder. Copy its `power` directory into `pipeline/.cache/power`; keep the extracted `baseline-exports` for comparison. Do not fetch again when reproducing this snapshot.

```powershell
.\.venv\Scripts\python pipeline/build.py
.\.venv\Scripts\python -m pytest pipeline/tests -q
.\.venv\Scripts\python pipeline/validate_snapshot.py --baseline "PATH_TO_EXTRACTED_ARCHIVE/baseline-exports"
.\.venv\Scripts\python pipeline/calibrate.py
npm ci
npm run build
npm test
npm run lint
npm run test:e2e
```

Browser tests require an available Chromium installation; `PW_CHROMIUM_PATH` can select one. The audited machine used an equivalent isolated package target rather than the example virtual environment. Locked dependencies and the build manifest record the actual runtime.

## Portfolio scope

A defensible description is: built a reproducible NASA POWER data pipeline for 38 Indonesian locations, validated 1.25 million daily temperature values, repaired a bootstrap boundary defect and Mann–Kendall variance calculation, and evaluated statistical sensitivity with independent references and seeded autocorrelation simulations.

Do not present the project as a predictive model, causal climate study, station-validated system, or proof that a fixed number of cities are warming. Deployment and CV editing are separate steps; neither was performed in this stage.
