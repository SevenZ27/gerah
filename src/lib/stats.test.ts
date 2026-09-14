import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { stripeColor } from './color'
import { num, signed } from './format'
import { haversineKm, nearestCity } from './geo'
import { coverRect, introState, nearestLoaded, preloadOrder } from './scroll'
import { anomalyToHz, HIGH_HZ, LOW_HZ } from './sonify'
import { birthWindow, birthYearRange, introChapters, personalComparison, windowMean } from './stats'
import type { CitiesFile, Series } from './types'

const root = resolve(process.cwd(), 'public/data')
const cities = JSON.parse(readFileSync(resolve(root, 'cities.json'), 'utf8')) as CitiesFile
const load = (slug: string) => JSON.parse(readFileSync(resolve(root, `series/${slug}.json`), 'utf8')) as Series
const jakarta = load('jakarta')

describe('intro copy is read from series/jakarta.json', () => {
  const city = cities.cities.find((c) => c.slug === 'jakarta')!
  const chapters = introChapters(jakarta, city, cities.meta)
  const text = chapters.map((c) => c.text).join(' ')

  it('uses the early and recent Tmax averages from the file', () => {
    const early = windowMean(jakarta.years, jakarta.tmax_mean, 1981, 1990)
    const recent = windowMean(jakarta.years, jakarta.tmax_mean, 2016, 2025)
    expect(text).toContain(`${num(early, 1)} °C`)
    expect(text).toContain(`${num(recent, 1)} °C`)
  })

  it('uses hot day averages and the hottest year from the file', () => {
    const hEarly = windowMean(jakarta.years, jakarta.hot_days, 1981, 1990)
    const hRecent = windowMean(jakarta.years, jakarta.hot_days, 2016, 2025)
    expect(text).toContain(`Dulu ${num(hEarly, 0)} hari`)
    expect(text).toContain(`sekarang ${num(hRecent, 0)} hari`)
    const hottest = jakarta.years[jakarta.tmax_mean.indexOf(Math.max(...jakarta.tmax_mean))]
    expect(text).toContain(`Tahun terpanas: ${hottest}`)
  })

  it('changes when the data changes (nothing typed by hand)', () => {
    const fake: Series = { ...jakarta, tmax_mean: jakarta.tmax_mean.map((v) => v + 3) }
    const other = introChapters(fake, city, cities.meta).map((c) => c.text).join(' ')
    expect(other).not.toEqual(text)
    expect(other).toContain(`${num(windowMean(fake.years, fake.tmax_mean, 1981, 1990), 1)} °C`)
  })
})

describe('personal comparison', () => {
  it('uses a centred 10 year window', () => {
    expect(birthWindow(jakarta.years, 2005)).toEqual([2000, 2009])
  })

  it('clips the window at the start of the data', () => {
    expect(birthWindow(jakarta.years, 1983)).toEqual([1981, 1987])
    expect(personalComparison(jakarta, 1983)!.clipped).toBe(true)
  })

  it('rejects years that leave too little data or overlap the recent window', () => {
    expect(birthWindow(jakarta.years, 1975)).toBeNull()
    expect(birthWindow(jakarta.years, 2012)).toBeNull()
    expect(birthYearRange(jakarta.years)).toEqual([1981, 2011])
  })

  it('matches a hand computed answer', () => {
    const p = personalComparison(jakarta, 2005)!
    const then = jakarta.tmax_mean.slice(2000 - 1981, 2010 - 1981).reduce((a, b) => a + b) / 10
    const now = jakarta.tmax_mean.slice(-10).reduce((a, b) => a + b) / 10
    expect(p.deltaTmax).toBeCloseTo(now - then, 10)
  })

  it('changes with city and birth year', () => {
    const a = personalComparison(jakarta, 2005)!
    const b = personalComparison(jakarta, 1990)!
    const c = personalComparison(load('medan'), 2005)!
    expect(a.deltaTmax).not.toBeCloseTo(b.deltaTmax, 5)
    expect(a.deltaTmax).not.toBeCloseTo(c.deltaTmax, 5)
    expect(a.deltaHot).not.toBeCloseTo(c.deltaHot, 5)
  })
})

describe('scroll sync', () => {
  it('maps one progress value to year, frame and stripes together', () => {
    expect(introState(0, 1981, 2025, 96)).toEqual({ yearIndex: 0, year: 1981, frame: 0, stripes: 1 })
    expect(introState(1, 1981, 2025, 96)).toEqual({ yearIndex: 44, year: 2025, frame: 95, stripes: 45 })
    const mid = introState(0.5, 1981, 2025, 96)
    expect(mid.year).toBe(2003)
    expect(mid.stripes).toBe(mid.year - 1981 + 1)
    expect(mid.frame).toBe(48)
  })

  it('never goes out of range', () => {
    expect(introState(-3, 1981, 2025, 96).year).toBe(1981)
    expect(introState(9, 1981, 2025, 96).frame).toBe(95)
    expect(introState(Number.NaN, 1981, 2025, 96).frame).toBe(0)
  })

  it('preloads first frame, every tenth, then the rest, each once', () => {
    const order = preloadOrder(96)
    expect(order.slice(0, 3)).toEqual([0, 9, 19])
    expect(new Set(order).size).toBe(96)
  })

  it('falls back to the nearest loaded frame', () => {
    const loaded = [true, false, false, false, true, false]
    expect(nearestLoaded(2, loaded)).toBe(0)
    expect(nearestLoaded(3, loaded)).toBe(4)
    expect(nearestLoaded(1, [false, false])).toBe(-1)
  })

  it('computes object-fit cover', () => {
    const r = coverRect(1600, 900, 375, 812)
    expect(r.h).toBeCloseTo(812)
    expect(r.x).toBeLessThan(0)
  })
})

describe('helpers', () => {
  it('finds the nearest capital', () => {
    // Monas, Jakarta
    expect(nearestCity(-6.1754, 106.8272, cities.cities).city.slug).toBe('jakarta')
    // Bogor is closer to Jakarta than to Bandung
    expect(nearestCity(-6.595, 106.816, cities.cities).city.slug).toBe('jakarta')
    expect(haversineKm(0, 0, 0, 1)).toBeCloseTo(111.19, 1)
  })

  it('maps anomalies to pitch and colour', () => {
    const lim = cities.meta.stripes_limit
    expect(anomalyToHz(-lim, lim)).toBeCloseTo(LOW_HZ)
    expect(anomalyToHz(lim * 5, lim)).toBeCloseTo(HIGH_HZ)
    expect(anomalyToHz(0.5, lim)).toBeGreaterThan(anomalyToHz(0.1, lim))
    expect(stripeColor(lim, lim)).not.toEqual(stripeColor(-lim, lim))
  })

  it('formats Indonesian numbers', () => {
    expect(num(29.38, 1)).toBe('29,4')
    expect(signed(0.111, 2)).toBe('+0,11')
    expect(signed(-0.004, 2)).toBe('0,00')
  })
})
