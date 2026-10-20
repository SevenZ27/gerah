export interface Trend {
  per_decade: number
  ci_low: number
  ci_high: number
  p: number
  tau: number
  significant: boolean
}

export interface CitySummary {
  slug: string
  capital: string
  province: string
  lat: number
  lon: number
  elevation_m: number
  trend_tmax: Trend
  trend_tmean: Trend
  trend_hot_days: Trend
  tmax_early: number
  tmax_recent: number
  hot_days_early: number
  hot_days_recent: number
  hottest_year: number
  max_abs_anomaly: number
  change_point: { first_year_after: number; p: number; shift: number }
  suspicious_step: boolean
  rank: number
}

export interface Meta {
  source: string
  api_version: string
  underlying: string
  parameters: string[]
  accessed: string
  period: [number, number]
  base_period: [number, number]
  early_window: [number, number]
  recent_window: [number, number]
  stripes_limit: number
  n_cities: number
  n_significant_tmax: number
  n_significant_warming: number
  suspicious_step: string[]
  shared_grid_cells: string[][]
  validation_summary?: {
    tmax: {
      raw_bh_q: { positive: number }
      raw_by_q: { positive: number }
      hr_lag3_by_q: { positive: number; unavailable: number }
      positive_supported_across_by_sensitivities: number
    }
  }
}

export interface CitiesFile {
  meta: Meta
  cities: CitySummary[]
}

export interface Series {
  slug: string
  capital: string
  province: string
  years: number[]
  tmax_mean: number[]
  tmean_mean: number[]
  tmax_highest: number[]
  hot_days: number[]
  anomaly_tmax: number[]
  base: { tmax_mean: number; tmean_mean: number; hot_days: number }
}

export interface MediaManifest {
  frames: number
  ready: boolean
}
