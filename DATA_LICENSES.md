# Data and licenses

## NASA POWER (temperature)

- Service: POWER Daily API, version v2.9.7 (from the response header), community RE, parameters `T2M_MAX` and `T2M`.
- Underlying data: MERRA-2 reanalysis. Fill value for missing data: -999 (none found in 1981-2025 for these 38 points).
- Accessed: 2026-09-13.
- Referencing page: https://power.larc.nasa.gov/docs/referencing/

Citation text requested by the POWER project, used as written:

> The data was obtained from National Aeronautics and Space Administration (NASA) Langley Research Center's Prediction Of Worldwide Energy Resources (POWER) project funded through the NASA Earth Science Division.

Data reference in the format they ask for (service name, version and access date): POWER Daily API v2.9.7, accessed 2026-09-13.

The same page asks users to send references or links of published work that uses POWER data to larc-power-project@mail.nasa.gov, and to let the project know when POWER data is passed on to other researchers. This repository redistributes derived annual values (not the raw daily files) in `public/data/`. Sending that notice is a manual step for the author.

## Open-Meteo Geocoding API (coordinates)

- https://open-meteo.com/en/docs/geocoding-api, 38 requests, results cached locally.
- Location data comes from GeoNames, licensed CC BY 4.0 (https://www.geonames.org/). GeoNames ids are stored per city in `pipeline/cities.csv`.

## Provincial capitals

- List of 38 provinces and capitals: https://kab-lannyjaya.kpu.go.id/blog/read/8555_daftar-38-provinsi-di-indonesia-beserta-ibu-kotanya
- Cross-checked with JDIH BPK (https://peraturan.bpk.go.id): Law No. 8/2022 (South Kalimantan, capital Banjarbaru), No. 14/2022 (South Papua, Merauke), No. 15/2022 (Central Papua, Nabire), No. 16/2022 (Highland Papua, Jayawijaya regency, where Wamena is), No. 17/2022 (West Sumatra, Padang), No. 29/2022 (Southwest Papua, Sorong).
- These are public government documents. Only names and capitals are used.

## Methods and design credits

- Warming stripes: Ed Hawkins, University of Reading, https://showyourstripes.info/
- TX90p hot day index: ETCCDI, https://etccdi.pacificclimate.org/list_27_indices.shtml
- Bootstrap for in-base percentiles: Zhang, X., Hegerl, G., Zwiers, F. W., and Kenyon, J. (2005). Avoiding inhomogeneity in percentile-based indices of temperature extremes. Journal of Climate, 18(11), 1641-1651.
- Sen's slope confidence interval: Gilbert, R. O. (1987). Statistical Methods for Environmental Pollution Monitoring. Van Nostrand Reinhold.
- Colour palette: ColorBrewer RdBu, Cynthia Brewer, Apache License 2.0 (through `d3-scale-chromatic`).

## Software

- GSAP 3.15.0 under the GSAP Standard "no charge" license: https://gsap.com/standard-license
- Lenis (MIT), React (MIT), D3 modules (ISC), Tailwind CSS (MIT), Inter via Fontsource (SIL Open Font License 1.1).
