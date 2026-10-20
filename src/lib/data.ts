import type { CitiesFile, MediaManifest, Series } from './types'
import { validateCities, validateSeries } from './validate'

const base = import.meta.env.BASE_URL

async function getJSON<T>(path: string): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)
  try {
  const res = await fetch(`${base}${path}`, { signal: controller.signal })
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`)
  return (await res.json()) as T
  } finally { clearTimeout(timer) }
}

export const loadCities = () => getJSON<CitiesFile>('data/cities.json').then(validateCities)

const seriesCache = new Map<string, Promise<Series>>()
export function loadSeries(slug: string): Promise<Series> {
  if (!/^[a-z0-9-]+$/.test(slug)) return Promise.reject(new Error('Invalid city'))
  let p = seriesCache.get(slug)
  if (!p) {
    p = getJSON<Series>(`data/series/${slug}.json`).then((s) => validateSeries(s, slug))
    p.catch(() => seriesCache.delete(slug))
    seriesCache.set(slug, p)
  }
  return p
}

export async function loadManifest(): Promise<MediaManifest> {
  try {
    const m = await getJSON<MediaManifest>('media/manifest.json')
    if (!Number.isInteger(m.frames) || m.frames < 1 || m.frames > 1000 || typeof m.ready !== 'boolean') throw new Error('Invalid media manifest')
    return m
  } catch {
    return { frames: 96, ready: false }
  }
}

export function frameUrl(set: 'desktop' | 'mobile', index: number): string {
  return `${base}media/frames/${set}/${String(index + 1).padStart(4, '0')}.webp`
}

export function stillUrl(name: 'start' | 'middle' | 'end'): string {
  return `${base}media/stills/${name}.webp`
}
