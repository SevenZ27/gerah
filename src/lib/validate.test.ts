import { describe, expect, it } from 'vitest'
import cities from '../../public/data/cities.json'
import jakarta from '../../public/data/series/jakarta.json'
import { validateCities, validateSeries } from './validate'

describe('published data contract', () => {
  it('accepts current exports', () => {
    expect(validateCities(cities).cities).toHaveLength(38)
    expect(validateSeries(jakarta, 'jakarta').years).toHaveLength(45)
  })
  it('rejects another city response', () => expect(() => validateSeries(jakarta, 'bandung')).toThrow())
  it('rejects missing years and non-finite temperatures', () => {
    expect(() => validateSeries({ ...jakarta, years: jakarta.years.slice(1) }, 'jakarta')).toThrow()
    expect(() => validateSeries({ ...jakarta, tmax_mean: jakarta.tmax_mean.map(() => Infinity) }, 'jakarta')).toThrow()
  })
  it('rejects duplicated city identifiers and invalid trend intervals', () => {
    expect(() => validateCities({ ...cities, cities: cities.cities.map(() => cities.cities[0]) })).toThrow()
    const invalid = structuredClone(cities)
    invalid.cities[0].trend_tmax.ci_low = 99
    expect(() => validateCities(invalid)).toThrow()
  })
})
