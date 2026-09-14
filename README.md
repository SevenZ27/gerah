# Gerah

How much hotter has your city become since 1981? A scroll story about daily temperature in Indonesia's 38 provincial capitals, 1981-2025.

![Gerah at 1440 px](docs/screenshots/desktop-top.png)

## Problem

"It feels hotter than when I was a kid" is something almost everyone in Indonesia says, but most people never see the numbers for their own city. Climate charts usually show a global average, in English, for a place that is not where you live. Gerah takes one daily temperature record per provincial capital and turns it into something you can scroll, compare with the year you were born, and even listen to.

## Who it's for

People in Indonesia who are curious about their own city, not climate scientists. The copy on the site is in casual Indonesian. Everything runs in the browser, there is no account and no tracking, and "use my location" only compares coordinates on your device.

## Demo

https://gerah-steven.vercel.app

## How it works

1. **Capitals.** `pipeline/cities.csv` lists the 38 provinces and capitals with a source URL for each row. The main list comes from a KPU page. I cross-checked it against the laws on JDIH BPK for the four new Papua provinces and for South Kalimantan, which caught one outdated entry: the KPU page still says Banjarmasin, but Law No. 8/2022 moved the capital to Banjarbaru. Coordinates come from the Open-Meteo Geocoding API (38 lookups, cached).
2. **Temperature.** `pipeline/fetch_power.py` calls the NASA POWER Daily API once per city for `T2M_MAX` and `T2M`, 1981-01-01 to 2025-12-31, with a pause between requests. Raw responses are cached in `pipeline/.cache/` and not committed.
3. **Analysis.** `pipeline/analysis.py` has the statistics, written with numpy and scipy and tested on synthetic data (`pipeline/tests/`):
   - annual mean of daily maximum temperature, anomaly against 1981-2010
   - hot days in the style of the ETCCDI TX90p index: days above the calendar-day 90th percentile of 1981-2010, 5-day window, with the Zhang et al. (2005) bootstrap for years inside the base period
   - Sen's slope with a Gilbert 95% confidence interval and a two-sided Mann-Kendall test with tie correction
   - a Pettitt change-point test, used only as a data quality flag
4. **Export.** `pipeline/build.py` writes `public/data/cities.json` (summary and ranking, 37 KB) and `public/data/series/<city>.json` (about 1.7 KB each), plus `docs/data-summary.md`.
5. **Site.** Vite, React, TypeScript and Tailwind. The opening section is pinned with GSAP ScrollTrigger (`scrub`) and smoothed with Lenis. One scroll progress value drives the year counter, the canvas frame and how many stripes are filled (`src/lib/scroll.ts`), so the three cannot drift apart. Charts are D3 scales rendered as SVG in React. The sonification uses the Web Audio API, one triangle note per year.

The iced tea image sequence is optional. `npm run frames` turns `media-src/gerah.mp4` into 96 WebP frames in two sizes and sets `public/media/manifest.json` to `ready: true`. Until that happens the canvas draws a procedural glass that shifts from blue to orange with the same scroll progress, and no frame requests are made.

### Run it

```bash
npm ci
npm run dev          # http://localhost:4172
npm test             # Vitest
npm run test:e2e     # Playwright, needs `npx playwright install chromium` once
npm run build

python -m pip install -r pipeline/requirements.txt
python pipeline/geocode.py      # only if cities.csv changes
npm run data                    # fetch_power.py + build.py, about 4 minutes after the download
npm run test:pipeline
```

## Data and licenses

- Temperature: NASA POWER Daily API v2.9.7 (MERRA-2), accessed 2026-09-13. Citation text and usage notes are in [DATA_LICENSES.md](DATA_LICENSES.md).
- Coordinates: Open-Meteo Geocoding API, based on GeoNames (CC BY 4.0).
- Provincial capitals: KPU Kabupaten Lanny Jaya and JDIH BPK, URLs per row in `pipeline/cities.csv`.
- Warming stripes design: Ed Hawkins (#ShowYourStripes). Colours: ColorBrewer RdBu.
- Code: MIT, see [LICENSE](LICENSE).

## Evaluation

There is no model here, so evaluation is about whether the numbers can be trusted.

- **Completeness.** 16,436 days per city, 0 missing values after handling the -999 fill value, checked automatically in `build.py` and again in `pipeline/tests/test_exports.py`.
- **Statistics tests.** 16 pytest cases: Sen's slope recovers a known slope of 0.03 exactly and ignores a +5 °C outlier, Kendall's tau matches scipy, pure noise is flagged significant about 5% of the time, TX90p gives 365 hot days for a year hotter than every base day and 366 in a leap year, and the bootstrapped base-period rate lands near 10%.
- **Sanity check on real data.** In 1981-2010 every city averages 37.8 to 39.7 hot days a year. By definition this should be close to 36.5 (10% of days), so the threshold code behaves as expected.
- **Results.** 19 of 38 capitals have a significant trend in daily maximum temperature (p < 0.05), and 18 of those are warming. The median trend across the 38 cities is +0.10 °C per decade for daily maximum and +0.15 °C for daily mean. Median hot days went from 37.7 a year in 1981-1990 to 63.8 in 2016-2025. Jakarta: +0.11 °C per decade (95% CI +0.04 to +0.20), 35.7 to 69.8 hot days a year.
- **A result I do not trust.** Palu shows -0.41 °C per decade. A Pettitt test finds a drop of about 1.9 °C starting in 1994, which looks like a change in the reanalysis input rather than weather. The site flags Palu instead of hiding it.
- **Web.** 16 Vitest cases, including one that proves the Jakarta numbers in the opening text are computed from `series/jakarta.json`. Playwright checks year, frame and stripes at 0%, 50% and 100% scroll, city and birth-year changes, sonification start and stop, reduced motion, and zero console errors at 375 px and 1440 px.
- **Not done yet.** No user testing so far. The plan is to ask five people to find their city and explain the stripes back in their own words.

## Limitations

- MERRA-2 has a grid of about 0.5° by 0.625°, roughly 50 km. One value covers the city and whatever sea or mountains are around it.
- That grid does not capture the urban heat island, so streets in the city center can be hotter than these numbers.
- This is not BMKG station data and will not match a local weather station exactly.
- Reanalysis is a weather model constrained by observations, not a direct measurement. When the observing system changes, the series can jump (see Palu).
- NASA POWER has no heat index or apparent temperature parameter. Computing one from daily mean humidity would be wrong, so the site uses plain air temperature.
- The base period is 1981-2010 because the daily data starts in 1981. It is already a bit warmer than 1961-1990, so anomalies here are on the conservative side.
- Mann-Kendall is not corrected for autocorrelation, and 38 tests at once means one or two "significant" results can be luck.
- No forecasts, and no claims about why one city warms faster than another.

## What I learned

- Reading the fine print of a free API matters. The first plan used a 76-year archive from another provider, but its free limit counts long requests as several calls, which made 38 cities impossible in one run. NASA POWER returns 45 years in one request of about 3.5 seconds.
- A plain percentile threshold makes the base-period years look cooler than they are. The bootstrap from Zhang et al. (2005) fixes that, but it means 29 threshold sets for each of the 30 base years. To keep that cheap I compute percentiles for all 365 days at once and only handle NaN row by row where the 5-day window runs past the start of the data. The full build for 38 cities takes about 4 minutes.
- The base-period window has to stay inside 1981-2010. Otherwise the 5-day window for 31 December 2010 quietly reads 1 and 2 January 2011, so the thresholds are built from a matrix that only holds base years.
- Official lists can be out of date. Cross-checking the KPU page against the actual laws caught the Banjarbaru change.
- Driving the counter, canvas and stripes from one progress value was simpler than syncing three animations, and it made the sync easy to unit test.
- A result that disagrees with every neighbour is a data question before it is a climate story. The Pettitt check came from staring at Palu.

## Credits

- Built by Steven Gerald Cahyadi ([SevenZ27](https://github.com/SevenZ27)).
- Temperature data: NASA Langley Research Center POWER Project.
- Warming stripes concept: Ed Hawkins, University of Reading.
- The iced tea visuals, once added, are made with an image-to-video model and then cut into frames with `scripts/make_frames.py`. Until then the opening uses a procedural placeholder drawn in code.
