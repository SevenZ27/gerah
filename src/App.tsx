import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useState } from 'react'
import { loadCities, loadManifest, loadSeries } from './lib/data'
import { useReducedMotion } from './lib/hooks'
import type { CitiesFile, MediaManifest, Series } from './lib/types'
import { Intro } from './sections/Intro'
import { Listen } from './sections/Listen'
import { Methods } from './sections/Methods'
import { Ranking } from './sections/Ranking'
import { Years } from './sections/Years'
import { YourCity } from './sections/YourCity'

gsap.registerPlugin(ScrollTrigger)

const DEFAULT_CITY = 'jakarta'
const DEFAULT_BIRTH = 2005

export default function App() {
  const reduced = useReducedMotion()
  const [data, setData] = useState<CitiesFile | null>(null)
  const [manifest, setManifest] = useState<MediaManifest | null>(null)
  const [jakarta, setJakarta] = useState<Series | null>(null)
  const [slug, setSlug] = useState(DEFAULT_CITY)
  const [series, setSeries] = useState<Series | null>(null)
  const [birthYear, setBirthYear] = useState(DEFAULT_BIRTH)
  const [year, setYear] = useState(2025)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([loadCities(), loadManifest(), loadSeries(DEFAULT_CITY)])
      .then(([c, m, j]) => {
        setData(c)
        setManifest(m)
        setJakarta(j)
      })
      .catch((e: Error) => setError(e.message))
  }, [])

  useEffect(() => {
    let alive = true
    loadSeries(slug)
      .then((s) => alive && setSeries(s))
      .catch((e: Error) => setError(e.message))
    return () => {
      alive = false
    }
  }, [slug])

  // smooth scroll, off for reduced motion
  useEffect(() => {
    if (reduced) return
    const lenis = new Lenis({ lerp: 0.12 })
    lenis.on('scroll', ScrollTrigger.update)
    const tick = (time: number) => lenis.raf(time * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
    return () => {
      gsap.ticker.remove(tick)
      lenis.destroy()
    }
  }, [reduced])

  // sections below the pinned intro change height when a city loads
  useEffect(() => {
    const id = requestAnimationFrame(() => ScrollTrigger.refresh())
    return () => cancelAnimationFrame(id)
  }, [series, data])

  if (error) {
    return (
      <main className="grid min-h-svh place-items-center bg-night p-6 text-white">
        <p>Data gagal dimuat ({error}). Coba muat ulang halamannya.</p>
      </main>
    )
  }
  if (!data || !manifest || !jakarta) {
    return (
      <main className="grid min-h-svh place-items-center bg-night text-white/70" aria-busy="true">
        <p>Memuat...</p>
      </main>
    )
  }

  const jakartaCity = data.cities.find((c) => c.slug === DEFAULT_CITY)!
  const city = data.cities.find((c) => c.slug === slug)!

  const pickCity = (s: string) => {
    setSlug(s)
    document.getElementById('kota')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
  }

  return (
    <>
      <a href="#kota" className="sr-only-focusable fixed top-3 left-3 z-50 rounded-lg bg-white px-4 py-2 text-ink">
        Lompat ke pilih kota
      </a>
      <main>
        <Intro series={jakarta} city={jakartaCity} meta={data.meta} manifest={manifest} reducedMotion={reduced} />
        <YourCity cities={data.cities} slug={slug} onCity={setSlug} birthYear={birthYear} onBirthYear={setBirthYear} series={series} />
        {series && series.slug === slug && (
          <>
            <Years series={series} city={city} meta={data.meta} selectedYear={year} onYear={setYear} />
            <Ranking cities={data.cities} meta={data.meta} slug={slug} onCity={pickCity} />
            <Listen series={series} meta={data.meta} />
          </>
        )}
        <Methods meta={data.meta} cities={data.cities} />
      </main>
      <footer className="bg-night px-5 py-10 text-[14px] text-white/70 md:px-10">
        <div className="mx-auto flex max-w-[1100px] flex-col gap-2 md:flex-row md:justify-between">
          <p>Gerah, dibuat oleh Steven Gerald Cahyadi. Data suhu: NASA POWER (MERRA-2).</p>
          <p>Tanpa cookie, tanpa pelacak. Lokasi hanya dihitung di browser.</p>
        </div>
      </footer>
    </>
  )
}
