# Gerah

Historical temperature exploration for 38 Indonesian provincial-capital locations, 1981–2025. React/TypeScript frontend, Python analysis, warming stripes, hot-day counts, and Web Audio sonification.

![Gerah desktop](docs/screenshots/desktop-intro-0.png)

Live app: https://gerah-id.vercel.app/ (first released and verified on 21 October 2026, Asia/Jakarta; the earlier feeding-avxo.vercel.app address redirects here). See the [portfolio case study](docs/portfolio-case-study.md) and [release record](docs/RELEASE-2026-10-21.md).

## Reproduce the analysis

Use Python 3.12.14 and install `pipeline/requirements.lock.txt` in an isolated environment. Restore the verified snapshot into `pipeline/.cache/power/` (38 responses, 38 provenance records, and manifest.json). Alternatively run `python pipeline/fetch_power.py` to retrieve a **new** snapshot; a new retrieval is not the historical snapshot.

Run `python pipeline/build.py`, then `python -m pytest pipeline/tests -q`. Rebuild does not make network requests. It verifies raw hashes, coordinates, units, LST, date coverage and numeric values, then validates statistics before replacing exports. `public/data/build-manifest.json` records raw/output/code hashes and package versions. Rebuilding the same snapshot should reproduce the exported file hashes.

Run `python pipeline/validate_snapshot.py --baseline PATH_TO_HISTORICAL_EXPORTS` for source/method comparisons and an independent full-period Jakarta bootstrap check. Run `python pipeline/calibrate.py` for the seeded finite-sample stress test. Historical exports and the raw archive are preserved with the local stage-two evidence package; they are not silently recreated from rounded current exports.

## Run the application

`npm ci`, `npm run dev`; preview port 4172. `npm run build`, `npm test`, `npm run lint`, and `npm run test:e2e` check the app. Browser tests use installed Chromium when `PW_CHROMIUM_PATH` is provided. On the audited Windows PC, explicit `PW_ALLOW_ANTIVIRUS_INJECTION=1` annotates a narrowly identified Kaspersky-injected request; other external requests still fail the app network assertion. No antivirus setting is changed.

## Data and statistical scope

The new NASA POWER v2.10.0 snapshot contains 624,568 location-days and 1,249,136 daily values (T2M_MAX and T2M), with complete 1981–2025 coverage at all 38 coordinates. It was retrieved on 20 October 2026; the original v2.9.7 raw archive was not found. This is grid-based reanalysis, not citywide station observations or street-level heat exposure.

The pipeline computes annual temperature summaries, a baseline-relative hot-day count, Sen slopes and Mann–Kendall tests. Bootstrap replaces a raw baseline year before rebuilding five-day windows. The Mann–Kendall variance formula has been corrected and compared with pyMannKendall. Confidence intervals now use SciPy's discrete rank endpoints and assume independent residuals.

Uncorrected Tmax testing flags 18 warming locations. BH sensitivity gives 14 and BY gives 10. Hamed–Rao lag-3 plus BY gives 14, with two unavailable Tmax diagnostics. These are sensitivity results, not alternative truths to select for a more impressive headline. Strong autocorrelation still causes excess false detections in the calibration experiment; inferential claims remain exploratory. Pettitt flags apply to both warming and cooling and do not prove data corruption or identify causes.

## Evidence

- [Stage-two findings and limits](docs/STAGE-2.md)
- [Analysis plan](docs/STATISTICAL-PLAN.md)
- [Data contract](docs/DATA-CONTRACT.md)
- [Generated numerical summary](docs/data-summary.md)
- [Recomputation and bootstrap evidence](docs/validation-evidence.json)
- [Calibration experiment](docs/calibration-evidence.json)
- [Per-location sensitivity results](public/data/validation.json)
- [Snapshot provenance](public/data/provenance.json)

No forecasts, causal climate attribution, user-adoption claims, or station-validation claims are made. NASA POWER attribution and other source credits are retained in DATA_LICENSES.md and the app.
