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
  const player = useRef<Player | null>(null)
  const n = series.years.length

  const stop = () => {
    player.current?.stop()
    player.current = null
  }

  // switching city or leaving the page stops the sound
  useEffect(() => stop, [series.slug])

  const play = () => {
    stop()
    setStep(0)
    setPlaying(true)
    player.current = playSeries(
      series.anomaly_tmax,
      meta.stripes_limit,
      (i) => setStep(i),
      () => {
        setPlaying(false)
        player.current = null
      },
    )
  }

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
            {step >= 0 && !playing ? 'Putar lagi' : 'Putar'}
          </button>
          <button
            type="button"
            onClick={stop}
            disabled={!playing}
            className="h-12 rounded-full border border-white/60 px-6 text-[16px] font-semibold disabled:opacity-40"
            data-testid="stop"
          >
            Stop
          </button>
          <span className="text-[14px] text-white/70">Volume pelan, cek dulu speaker kamu.</span>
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

        <p className="tnum mt-5 min-h-[2.5em] text-[20px] md:text-[24px]" aria-live="polite" data-testid="listen-caption">
          {step < 0 ? (
            <span className="text-white/60">Tekan Putar untuk mulai.</span>
          ) : (
            <>
              <span className="font-semibold">{series.years[k]}</span>: {signed(series.anomaly_tmax[k], 2)} °C dibanding rata-rata,{' '}
              {series.anomaly_tmax[k] >= 0 ? 'nada lebih tinggi' : 'nada lebih rendah'}
              {!playing && step >= n - 1 && '. Selesai.'}
            </>
          )}
        </p>
      </div>
    </section>
  )
}
