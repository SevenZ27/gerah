import { useEffect, useRef, useState } from 'react'
import { stripeColor } from '../lib/color'
import { num, signed } from '../lib/format'
import { NOTE_SECONDS, playSeries, totalSeconds, type Player } from '../lib/sonify'
import type { Meta, Series } from '../lib/types'

interface Props {
  series: Series
  meta: Meta
}

export function Listen({ series, meta }: Props) {
  const [step, setStep] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [paused, setPaused] = useState(false)
  const [busy, setBusy] = useState(false)
  const [volume, setVolume] = useState(50)
  const [completed, setCompleted] = useState(false)
  const [error, setError] = useState('')
  const player = useRef<Player | null>(null)
  const generation = useRef(0)
  const n = series.years.length

  const stop = () => {
    generation.current++
    player.current?.stop()
    player.current = null
    setPlaying(false)
    setPaused(false)
    setBusy(false)
  }

  // switching city or leaving the page stops the sound
  useEffect(() => stop, [series.slug])

  const play = async () => {
    stop()
    const ticket = generation.current
    setError('')
    const from = completed ? 0 : Math.max(0, step)
    setCompleted(false)
    setStep(from)
    setPlaying(true)
    try {
      const current = playSeries(
        series.anomaly_tmax.slice(from),
        meta.stripes_limit,
        (i) => { if (generation.current === ticket) setStep(from + i) },
        () => {
          if (generation.current !== ticket) return
          setPlaying(false)
          setPaused(false)
          setCompleted(true)
          player.current = null
        },
        volume / 100,
      )
      player.current = current
      await current.context.resume()
      if (player.current === current && current.context.state !== 'running') throw new Error('Audio suspended')
    } catch {
      if (generation.current !== ticket) return
      stop()
      setError('Audio belum bisa diputar. Coba lagi atau gunakan grafik dan tabel untuk menjelajahi data.')
    }
  }

  const togglePause = async () => {
    const current = player.current
    if (!current || busy) return
    const ticket = generation.current
    setBusy(true)
    try {
      if (paused) await current.context.resume()
      else await current.context.suspend()
      if (generation.current === ticket) setPaused(!paused)
    } catch {
      if (generation.current === ticket) {
        stop()
        setError('Audio terhenti. Tekan Putar untuk mencoba lagi dari tahun yang dipilih.')
      }
    } finally {
      if (generation.current === ticket) setBusy(false)
    }
  }

  useEffect(() => {
    const hide = () => { if (document.hidden) stop() }
    document.addEventListener('visibilitychange', hide)
    return () => document.removeEventListener('visibilitychange', hide)
  }, [])

  const k = step >= 0 ? step : 0
  return (
    <section id="dengar" className="on-dark bg-night px-5 py-16 text-white md:px-10 md:py-24" aria-labelledby="dengar-title">
      <div className="mx-auto max-w-[1100px]">
        <p className="text-[13px] font-semibold tracking-wide text-[#f5a47f] uppercase">Dengar datanya</p>
        <h2 id="dengar-title" className="mt-2 max-w-[24ch] text-[30px] leading-tight font-semibold tracking-[-0.02em] md:text-[44px]">
          {n} tahun {series.capital} dalam {num(totalSeconds(n), 0)} detik.
        </h2>
        <p className="mt-3 max-w-[60ch] text-[17px] leading-relaxed text-white/75">
          Tiap tahun jadi satu nada. Makin panas dibanding rata-rata {meta.base_period[0]}-{meta.base_period[1]}, makin tinggi nadanya. Nada paling
          rendah artinya {signed(-meta.stripes_limit, 1)} °C atau lebih adem, paling tinggi {signed(meta.stripes_limit, 1)} °C atau lebih panas.
          Satu nada {num(NOTE_SECONDS, 2)} detik. Teks di bawah ngikutin nadanya, jadi yang ga pakai suara tetap bisa ikut.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={play}
            disabled={playing}
            className="h-12 rounded-full bg-white px-6 text-[16px] font-semibold text-ink disabled:opacity-50"
            data-testid="play"
          >
            {step >= n - 1 && !playing ? 'Putar lagi' : 'Putar'}
          </button>
          <button type="button" onClick={togglePause} disabled={!playing || busy}
            className="h-12 rounded-full border border-white/60 px-6 font-semibold disabled:opacity-40"
            data-testid="pause">{paused ? 'Lanjutkan' : 'Jeda'}</button>
          <button
            type="button"
            onClick={stop}
            disabled={!playing}
            className="h-12 rounded-full border border-white/60 px-6 text-[16px] font-semibold disabled:opacity-40"
            data-testid="stop"
          >
            Stop
          </button>
          <span className="text-[14px] text-white/70">Mulai dengan volume pelan.</span>
        </div>

        {error && <p role="alert" className="mt-4 text-white">{error}</p>}
        <div className="mt-6 grid gap-5 sm:grid-cols-[2fr_1fr]">
          <label className="block text-[14px]">
            <span className="flex justify-between gap-3"><span>Mulai dari tahun</span><span className="tnum">{series.years[k]}</span></span>
            <input type="range" min="0" max={n - 1} value={k} aria-label="Tahun audio"
              aria-valuetext={String(series.years[k])} className="mt-2 h-11 w-full"
              onChange={(e) => { stop(); setCompleted(false); setStep(Number(e.target.value)); setError('') }} />
            <span className="flex justify-between text-white/70"><span>{series.years[0]}</span><span>{series.years[n - 1]}</span></span>
          </label>
          <label className="block text-[14px]">
            <span className="flex justify-between"><span>Volume</span><span className="tnum">{volume}%</span></span>
            <input type="range" min="0" max="100" value={volume} aria-label="Volume audio" className="mt-2 h-11 w-full"
              onChange={(e) => { const v = Number(e.target.value); setVolume(v); player.current?.setVolume(v / 100) }} />
            <span className="text-white/70">{volume === 0 ? 'Senyap — animasi tetap berjalan.' : 'Volume perangkat juga memengaruhi suara.'}</span>
          </label>
        </div>
        <div className="mt-8 flex h-16 w-full items-end gap-[2px]" aria-hidden="true">
          {series.anomaly_tmax.map((a, i) => {
            const h = 20 + ((Math.max(-meta.stripes_limit, Math.min(meta.stripes_limit, a)) + meta.stripes_limit) / (2 * meta.stripes_limit)) * 80
            return (
              <div
                key={series.years[i]}
                className="flex-1 rounded-t-[2px]"
                style={{ height: `${h}%`, background: stripeColor(a, meta.stripes_limit), opacity: step < 0 || i <= step ? 1 : 0.25 }}
              />
            )
          })}
        </div>

        <p className="tnum mt-5 min-h-[2.5em] text-[20px] md:text-[24px]" data-testid="listen-caption">
          {step < 0 ? (
            <span className="text-white/60">Tekan Putar untuk mulai.</span>
          ) : (
            <>
              <span className="font-semibold">{series.years[k]}</span>: {signed(series.anomaly_tmax[k], 2)} °C dibanding rata-rata,{' '}
              {series.anomaly_tmax[k] >= 0 ? 'nada lebih tinggi' : 'nada lebih rendah'}
              {completed && '. Selesai.'}
            </>
          )}
        </p>
        <p className="text-[14px] text-white/75" aria-live="polite">
          {playing ? paused ? 'Dijeda. Lanjutkan untuk meneruskan nada.' : 'Sedang diputar. Geser tahun untuk berhenti dan memilih titik mulai.' : 'Pilih tahun, lalu tekan Putar. Ini pemetaan data ke nada, bukan rekaman suara cuaca.'}
        </p>
        <a href="#garis" className="mt-5 inline-flex min-h-11 items-center underline underline-offset-4">Lihat angka dan grafik {series.capital}</a>
      </div>
    </section>
  )
}
