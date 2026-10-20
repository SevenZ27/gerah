# Gerah — exploring historical temperature through charts and sound

Gerah is a React and TypeScript application for exploring daily-temperature summaries at 38 Indonesian provincial-capital coordinates from 1981 to 2025. A Python pipeline turns NASA POWER reanalysis into annual charts, warming stripes, baseline-relative hot-day counts, and audio. Users can choose a location, compare periods, inspect individual years, and hear temperature anomalies mapped to pitch.

Live app: [Gerah](https://feeding-avxo.vercel.app/). Source and supporting evidence: [SevenZ27/gerah](https://github.com/SevenZ27/gerah). This case study describes the October 2026 production release. See the [release record](RELEASE-2026-10-21.md) for verification.

## Problem and approach

A temperature trend is difficult to understand through a single headline. Gerah connects the long-term series to individual years and a personal comparison period, while keeping the data definition and uncertainty accessible. Every city uses the same anomaly color scale. Audio follows the same anomaly concept: higher anomalies produce higher pitches on a logarithmic frequency scale.

The frontend uses React, TypeScript, D3 scales, GSAP, and Web Audio. Charts, accessible controls, and a numerical table provide complementary ways to inspect the series. Navigation preserves the selected year. Audio supports volume, pause/resume, start-year selection, and cleanup when switching cities or hiding the page.

## Data engineering

The current snapshot contains **624,568 location-days and 1,249,136 daily temperature values** across 38 coordinates. The two variables are daily maximum and daily mean temperature. Each response is retained with request metadata and a SHA-256 hash. The pipeline checks units, coordinates, time standard, complete calendars, finite values, and temperature consistency before producing exports.

The original raw archive was not found in the checked locations, so the October release uses a newly retrieved NASA POWER v2.10.0 snapshot. It is explicitly documented as a refresh, not recovery of the original bytes. Repeated builds reproduced all 41 numerical and provenance exports byte for byte.

## Statistical debugging and evaluation

The audit found a bootstrap boundary defect: replacing already-built windows left held-out-year observations in neighbouring windows. The corrected algorithm replaces the raw baseline year before rebuilding the windows. A separately implemented reference matched all 45 Jakarta years. Across the 38 locations, the largest annual correction was approximately 0.897 hot days.

A second defect affected Mann–Kendall variance. Corrected scores, variances, p-values, and slopes were checked against pyMannKendall; Sen confidence intervals now use SciPy's discrete rank endpoints. Sensitivity analysis includes fixed autocorrelation lags, separate multiple-testing families, and unavailable-result handling.

Evaluation exposed a substantive limitation. In 400 null simulations with strong AR(1) autocorrelation, the uncorrected Mann–Kendall rejection rate was 38%; a lag-3 Hamed–Rao correction reduced it to 18.75%, still above the nominal 5%. The application therefore presents inference as exploratory. This result is evidence of method evaluation, not a claim that the correction solves dependence.

## Verification

- 35 Python tests for data contracts and statistical calculations.
- 20 frontend tests.
- 24 browser cases across desktop and mobile emulation, including touch interaction, responsive layouts, failure recovery, and audio controls.
- AudioContext and AnalyserNode checks established zero signal at zero volume and nonzero signal after increasing volume.
- Rendered desktop and mobile screenshots were inspected.

These checks do not substitute for physical-device testing, Safari/iOS coverage, or a participant usability study. No user-adoption or usability-improvement metrics are claimed.

## Scope and limits

NASA POWER provides gridded reanalysis, not a street-level measurement or station-validated citywide average. The app does not forecast temperature or attribute causes. Hot-day outputs are baseline-relative day counts, with fractional bootstrap averages, rather than the standard percentage index. Change-point flags identify patterns to inspect, not proven data corruption.

The strongest portfolio contribution is the combination of an interactive product with traceable data, reproducible exports, independent numerical checks, and explicit evidence about statistical failure modes.

## Supporting evidence

- [Data and statistical report](STAGE-2.md)
- [UX and audio report](STAGE-3.md)
- [Analysis plan](STATISTICAL-PLAN.md)
- [Data contract](DATA-CONTRACT.md)
- [Recomputation evidence](validation-evidence.json)
- [Calibration results](calibration-evidence.json)
- [Build reproducibility](rebuild-evidence.json)
- [Desktop audio interface](screenshots/desktop-stage3-audio.png)
- [Mobile chart interface](screenshots/mobile-stage3-chart.png)

NASA's [daily API documentation](https://power.larc.nasa.gov/docs/services/api/temporal/daily/), [SciPy's Theil–Sen documentation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.theilslopes.html), and the [pyMannKendall source](https://github.com/mmhs013/pyMannKendall) support the data and method definitions.
