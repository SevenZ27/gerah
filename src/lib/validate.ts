import type { CitiesFile, Series } from './types'

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid data object')
  return value as Record<string, unknown>
}
function check(condition: unknown): asserts condition {
  if (!condition) throw new Error('Data does not match the Gerah contract')
}
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const text = (v: unknown) => typeof v === 'string' && v.trim().length > 0
const years = (v: unknown): v is number[] => Array.isArray(v) && v.length === 2 && v.every(Number.isInteger) && v[0] <= v[1]

export function validateSeries(value: unknown, slug: string): Series {
  const s = object(value)
  check(s.slug === slug && text(s.capital) && text(s.province))
  check(Array.isArray(s.years) && s.years.length === 45 && s.years.every((v, i) => v === 1981 + i))
  for (const key of ['tmax_mean', 'tmean_mean', 'tmax_highest', 'hot_days', 'anomaly_tmax']) {
    const a = s[key]
    check(Array.isArray(a) && a.length === s.years.length && a.every(finite))
    if (key === 'hot_days') check(a.every((v) => v >= 0 && v <= 366))
    else check(a.every((v) => Math.abs(v) <= 100))
  }
  const base = object(s.base)
  check(['tmax_mean', 'tmean_mean', 'hot_days'].every((k) => finite(base[k])))
  return value as Series
}

export function validateCities(value: unknown): CitiesFile {
  const root = object(value)
  const m = object(root.meta)
  check(Array.isArray(root.cities) && root.cities.length === 38 && m.n_cities === 38)
  check(years(m.period) && m.period[0] === 1981 && m.period[1] === 2025)
  for (const k of ['base_period', 'early_window', 'recent_window']) {
    check(years(m[k]) && m[k][0] >= 1981 && m[k][1] <= 2025)
  }
  check(finite(m.stripes_limit) && m.stripes_limit > 0)
  check(['source', 'api_version', 'underlying', 'accessed'].every((k) => text(m[k])))
  check(Array.isArray(m.parameters) && m.parameters.includes('T2M_MAX') && m.parameters.includes('T2M'))
  check(Array.isArray(m.suspicious_step) && m.suspicious_step.every(text))
  check(Array.isArray(m.shared_grid_cells) && m.shared_grid_cells.every((g) => Array.isArray(g) && g.every(text)))
  const slugs = new Set<string>()
  for (const raw of root.cities) {
    const c = object(raw)
    check(typeof c.slug === 'string' && /^[a-z0-9-]+$/.test(c.slug) && !slugs.has(c.slug))
    slugs.add(c.slug)
    check(text(c.capital) && text(c.province))
    check(finite(c.lat) && Math.abs(c.lat) <= 90 && finite(c.lon) && Math.abs(c.lon) <= 180)
    for (const k of ['elevation_m', 'tmax_early', 'tmax_recent', 'hot_days_early', 'hot_days_recent', 'max_abs_anomaly']) check(finite(c[k]))
    check(Number.isInteger(c.hottest_year) && Number(c.hottest_year) >= 1981 && Number(c.hottest_year) <= 2025)
    check(Number.isInteger(c.rank) && Number(c.rank) >= 1 && Number(c.rank) <= 38 && typeof c.suspicious_step === 'boolean')
    for (const k of ['trend_tmax', 'trend_tmean', 'trend_hot_days']) {
      const t = object(c[k])
      check(['per_decade', 'ci_low', 'ci_high', 'p', 'tau'].every((key) => finite(t[key])))
      check(Number(t.p) >= 0 && Number(t.p) <= 1 && Number(t.ci_low) <= Number(t.ci_high))
      check(typeof t.significant === 'boolean')
    }
    const cp = object(c.change_point)
    check(finite(cp.p) && cp.p >= 0 && cp.p <= 1 && finite(cp.shift) && Number.isInteger(cp.first_year_after))
  }
  check(slugs.has('jakarta'))
  if (m.validation_summary !== undefined) {
    const summary = object(object(m.validation_summary).tmax)
    for (const key of ['raw_bh_q', 'raw_by_q', 'hr_lag3_by_q']) {
      const counts = object(summary[key])
      check(Number.isInteger(counts.positive) && Number(counts.positive) >= 0 && Number(counts.positive) <= 38)
    }
    check(Number.isInteger(object(summary.hr_lag3_by_q).unavailable))
    check(Number.isInteger(summary.positive_supported_across_by_sensitivities))
  }
  for (const k of ['n_significant_tmax', 'n_significant_warming']) check(Number.isInteger(m[k]) && Number(m[k]) >= 0 && Number(m[k]) <= 38)
  return value as CitiesFile
}
