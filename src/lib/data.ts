import type { CitiesFile, MediaManifest, Series } from './types'

const base = import.meta.env.BASE_URL

async function getJSON<T>(path: string): Promise<T> {
  const res = await fetch(`${base}${path}`)
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`)
  return (await res.json()) as T
}

export const loadCities = () => getJSON<CitiesFile>('data/cities.json')

const seriesCache = new Map<string, Promise<Series>>()
export function loadSeries(slug: string): Promise<Series> {
  let p = seriesCache.get(slug)
  if (!p) {
    p = getJSON<Series>(`data/series/${slug}.json`)
    p.catch(() => seriesCache.delete(slug))
    seriesCache.set(slug, p)
  }
  return p
}

export async function loadManifest(): Promise<MediaManifest> {
  try {
    const m = await getJSON<MediaManifest>('media/manifest.json')
    return { frames: m.frames || 96, ready: Boolean(m.ready) }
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
