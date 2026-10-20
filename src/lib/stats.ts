import { num, signed } from './format'
import type { CitySummary, Meta, Series } from './types'

export function windowMean(years: number[], values: number[], start: number, end: number): number {
  let sum = 0
  let n = 0
  years.forEach((y, i) => {
    if (y >= start && y <= end) {
      sum += values[i]
      n++
    }
  })
  if (n === 0) throw new Error(`no data between ${start} and ${end}`)
  return sum / n
}

export const RECENT_YEARS = 10
export const MIN_BIRTH_WINDOW = 5

/** The last ten years in the data, e.g. 2016-2025. */
export function recentWindow(years: number[]): [number, number] {
  const last = years[years.length - 1]
  return [last - RECENT_YEARS + 1, last]
}

/**
 * Ten years around the birth year (5 before, the birth year and 4 after), cut to the data range.
 * Returns null when fewer than 5 years are left or when it would overlap the recent window.
 */
export function birthWindow(years: number[], birthYear: number): [number, number] | null {
  const first = years[0]
  const start = Math.max(first, birthYear - 5)
  const end = Math.min(years[years.length - 1], birthYear + 4)
  if (end - start + 1 < MIN_BIRTH_WINDOW) return null
  if (end >= recentWindow(years)[0]) return null
  return [start, end]
}

export function birthYearRange(years: number[]): [number, number] {
  let lo = years[0] - 10
  while (!birthWindow(years, lo)) lo++
  let hi = years[years.length - 1]
  while (!birthWindow(years, hi)) hi--
  return [lo, hi]
}

export interface Personal {
  birth: [number, number]
  recent: [number, number]
  clipped: boolean
  tmaxThen: number
  tmaxNow: number
  deltaTmax: number
  hotThen: number
  hotNow: number
  deltaHot: number
}

export function personalComparison(series: Series, birthYear: number): Personal | null {
  const birth = birthWindow(series.years, birthYear)
  if (!birth) return null
  const recent = recentWindow(series.years)
  const tmaxThen = windowMean(series.years, series.tmax_mean, ...birth)
  const tmaxNow = windowMean(series.years, series.tmax_mean, ...recent)
  const hotThen = windowMean(series.years, series.hot_days, ...birth)
  const hotNow = windowMean(series.years, series.hot_days, ...recent)
  return {
    birth,
    recent,
    clipped: birth[1] - birth[0] + 1 < RECENT_YEARS,
    tmaxThen,
    tmaxNow,
    deltaTmax: tmaxNow - tmaxThen,
    hotThen,
    hotNow,
    deltaHot: hotNow - hotThen,
  }
}

export interface Chapter {
  from: number
  to: number
  kicker: string
  text: string
}

/** Copy for the pinned intro. Every number comes from the series and summary passed in. */
export function introChapters(series: Series, city: CitySummary, meta: Meta): Chapter[] {
  const [e0, e1] = meta.early_window
  const [r0, r1] = meta.recent_window
  const [b0, b1] = meta.base_period
  const tEarly = windowMean(series.years, series.tmax_mean, e0, e1)
  const tRecent = windowMean(series.years, series.tmax_mean, r0, r1)
  const hEarly = windowMean(series.years, series.hot_days, e0, e1)
  const hRecent = windowMean(series.years, series.hot_days, r0, r1)
  const hottestIdx = series.tmax_mean.indexOf(Math.max(...series.tmax_mean))
  const t = city.trend_tmax
  const trendText = t.significant
    ? `Estimasi trennya ${signed(t.per_decade, 2)} °C per dekade, dengan p < 0,05 pada uji Mann-Kendall tanpa koreksi autokorelasi dan pengujian banyak kota.`
    : `Trennya ${signed(t.per_decade, 2)} °C per dekade, tapi secara statistik belum jelas.`
  return [
    {
      from: 0,
      to: 0.25,
      kicker: `${series.capital}, ${e0}-${e1}`,
      text: `Rata-rata suhu maksimum hariannya ${num(tEarly, 1)} °C.`,
    },
    {
      from: 0.25,
      to: 0.5,
      kicker: 'Satu garis, satu tahun',
      text: `Biru artinya lebih adem dari rata-rata ${b0}-${b1}, merah lebih panas.`,
    },
    {
      from: 0.5,
      to: 0.75,
      kicker: 'Hari panas',
      text: `Dulu ${num(hEarly, 0)} hari per tahun (${e0}-${e1}), sekarang ${num(hRecent, 0)} hari per tahun (${r0}-${r1}).`,
    },
    {
      from: 0.75,
      to: 1.0001,
      kicker: `${series.capital}, ${r0}-${r1}`,
      text: `Suhu maksimum rata-rata sekarang ${num(tRecent, 1)} °C. Tahun terpanas: ${series.years[hottestIdx]}. ${trendText}`,
    },
  ]
}

export function chapterAt(chapters: Chapter[], progress: number): number {
  const i = chapters.findIndex((c) => progress >= c.from && progress < c.to)
  return i === -1 ? chapters.length - 1 : i
}
