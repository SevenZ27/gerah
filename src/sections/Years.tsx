import { scaleBand, scaleLinear } from 'd3-scale'
import { useMemo } from 'react'
import { yearControls } from '../components/yearControls'
import { stripeColor } from '../lib/color'
import { num, signed } from '../lib/format'
import { useElementWidth } from '../lib/hooks'
import { windowMean } from '../lib/stats'
import type { CitySummary, Meta, Series } from '../lib/types'

interface Props {
  series: Series
  city: CitySummary
  meta: Meta
  selectedYear: number
  onYear: (y: number) => void
}

export function Years({ series, city, meta, selectedYear, onYear }: Props) {
  const i = Math.max(0, series.years.indexOf(selectedYear))
  const [b0, b1] = meta.base_period
  const [e0, e1] = meta.early_window
  const [r0, r1] = meta.recent_window
  const warmest = series.years[series.anomaly_tmax.indexOf(Math.max(...series.anomaly_tmax))]
  const coolest = series.years[series.anomaly_tmax.indexOf(Math.min(...series.anomaly_tmax))]
  const hotEarly = windowMean(series.years, series.hot_days, e0, e1)
  const hotRecent = windowMean(series.years, series.hot_days, r0, r1)

  const valueText = (k: number) =>
    `${series.years[k]}: suhu maksimum rata-rata ${num(series.tmax_mean[k], 2)} °C, ${signed(series.anomaly_tmax[k], 2)} °C dibanding ${b0}-${b1}, ${num(series.hot_days[k], 0)} hari panas`

  return (
    <>
      <section id="garis" className="px-5 py-16 md:px-10 md:py-24" aria-labelledby="garis-title">
        <div className="mx-auto max-w-[1100px]">
          <p className="text-[13px] font-semibold tracking-wide text-hot-ink uppercase">Garis-garis tahun</p>
          <h2 id="garis-title" className="mt-2 text-[30px] leading-tight font-semibold tracking-[-0.02em] md:text-[44px]">
            {series.capital}, {series.years[0]}-{series.years[series.years.length - 1]}
          </h2>
          <p className="mt-3 max-w-[60ch] text-[17px] leading-relaxed text-muted">
            Tiap garis satu tahun, warnanya dari rata-rata suhu maksimum harian dibanding rata-rata {b0}-{b1} ({num(series.base.tmax_mean, 1)} °C).
            Skala warnanya sama untuk semua kota, dikunci di ±{num(meta.stripes_limit, 2)} °C. Tahun paling panas {warmest}, paling adem {coolest}.
          </p>
          <StripesChart series={series} meta={meta} selectedYear={selectedYear} onYear={onYear} valueText={valueText} />
          <Readout series={series} k={i} base={`${b0}-${b1}`} />
          <label className="mt-5 block max-w-xl text-[14px] font-medium">
            Pilih tahun: <span className="tnum">{selectedYear}</span>
            <input aria-label="Tahun grafik" type="range" min={series.years[0]} max={series.years[series.years.length - 1]}
              value={selectedYear} onChange={(e) => onYear(Number(e.target.value))} className="mt-1 block w-full" />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="min-h-11 rounded-full border border-line px-4 text-[14px]" onClick={() => onYear(coolest)}>Teradem · {coolest}</button>
            <button className="min-h-11 rounded-full border border-line px-4 text-[14px]" onClick={() => onYear(warmest)}>Terpanas · {warmest}</button>
            <a href="#dengar" className="inline-flex min-h-11 items-center px-4 text-[14px] underline underline-offset-4">Dengar pola kota ini</a>
          </div>
        </div>
      </section>

      <section id="hari-panas" className="px-5 py-16 md:px-10 md:py-24" aria-labelledby="panas-title">
        <div className="mx-auto max-w-[1100px]">
          <p className="text-[13px] font-semibold tracking-wide text-hot-ink uppercase">Hari panas per tahun</p>
          <h2 id="panas-title" className="mt-2 max-w-[22ch] text-[30px] leading-tight font-semibold tracking-[-0.02em] md:text-[44px]">
            Dari {num(hotEarly, 0)} jadi {num(hotRecent, 0)} hari panas setahun.
          </h2>
          <p className="mt-3 max-w-[60ch] text-[17px] leading-relaxed text-muted">
            Hari panas di sini artinya hari yang suhu maksimumnya di atas 10% hari terpanas untuk tanggal yang sama di {b0}-{b1}. Jadi ukurannya
            relatif ke kota itu sendiri: di periode acuan, rata-ratanya sekitar {num(series.base.hot_days, 0)} hari setahun. Angka di atas
            membandingkan rata-rata {e0}-{e1} dengan {r0}-{r1}. Trennya {signed(city.trend_hot_days.per_decade, 1)} hari per dekade
            {city.trend_hot_days.significant ? '' : ' (belum jelas secara statistik)'}.
          </p>
          <HotDaysChart series={series} selectedYear={selectedYear} onYear={onYear} valueText={valueText} />
          <Readout series={series} k={i} base={`${b0}-${b1}`} />
          <details className="mt-8 rounded-2xl bg-white/70 ring-1 ring-line">
            <summary className="cursor-pointer px-5 py-4 text-[15px] font-medium">Lihat semua angka per tahun (tabel)</summary>
            <div className="max-h-[420px] overflow-auto px-5 pb-5" tabIndex={0} role="region" aria-label={`Tabel tahunan ${series.capital}`}>
              <table className="tnum w-full text-left text-[14px]" data-testid="year-table">
                <caption className="sr-only">
                  Angka tahunan {series.capital}, {series.years[0]}-{series.years[series.years.length - 1]}
                </caption>
                <thead className="sticky top-0 bg-[#faf8f5] text-muted">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-medium">Tahun</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Suhu maks. rata-rata</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Anomali</th>
                    <th scope="col" className="py-2 pr-3 font-medium">Hari panas</th>
                    <th scope="col" className="py-2 font-medium">Suhu tertinggi</th>
                  </tr>
                </thead>
                <tbody>
                  {series.years.map((y, k) => (
                    <tr key={y} className="border-t border-line">
                      <th scope="row" className="py-1.5 pr-3 font-medium">{y}</th>
                      <td className="py-1.5 pr-3">{num(series.tmax_mean[k], 2)} °C</td>
                      <td className="py-1.5 pr-3">{signed(series.anomaly_tmax[k], 2)} °C</td>
                      <td className="py-1.5 pr-3">{num(series.hot_days[k], 1)}</td>
                      <td className="py-1.5">{num(series.tmax_highest[k], 1)} °C</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      </section>
    </>
  )
}


function Readout({ series, k, base }: { series: Series; k: number; base: string }) {
  return (
    <p className="tnum mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-[15px]" aria-live="polite">
      <span className="text-[22px] font-semibold tracking-tight">{series.years[k]}</span>
      <span>
        suhu maks. <strong className="font-semibold">{num(series.tmax_mean[k], 2)} °C</strong>
      </span>
      <span>
        <strong className={series.anomaly_tmax[k] >= 0 ? 'font-semibold text-hot-ink' : 'font-semibold text-cool-ink'}>
          {signed(series.anomaly_tmax[k], 2)} °C
        </strong>{' '}
        vs {base}
      </span>
      <span>
        <strong className="font-semibold">{num(series.hot_days[k], 0)}</strong> hari panas
      </span>
    </p>
  )
}

interface ChartProps {
  series: Series
  selectedYear: number
  onYear: (y: number) => void
  valueText: (k: number) => string
}

function StripesChart({ series, meta, selectedYear, onYear, valueText }: ChartProps & { meta: Meta }) {
  const { onKeyDown, onPointer, idx } = yearControls(series.years, selectedYear, onYear)
  const n = series.years.length
  return (
    <div className="mt-8">
      <div
        role="slider"
        tabIndex={0}
        aria-label={`Warming stripes ${series.capital}. Pakai panah kiri dan kanan untuk pilih tahun.`}
        aria-valuemin={series.years[0]}
        aria-valuemax={series.years[n - 1]}
        aria-valuenow={selectedYear}
        aria-valuetext={valueText(idx)}
        onKeyDown={onKeyDown}
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        className="relative flex h-[180px] w-full cursor-crosshair touch-pan-y overflow-hidden rounded-md md:h-[280px]"
        data-testid="stripes"
      >
        {series.anomaly_tmax.map((a, k) => (
          <div key={series.years[k]} className="h-full flex-1" style={{ background: stripeColor(a, meta.stripes_limit) }} />
        ))}
        <div
          className="pointer-events-none absolute inset-y-0 border-x-2 border-ink"
          style={{ left: `${(idx / n) * 100}%`, width: `${100 / n}%` }}
          aria-hidden="true"
        />
      </div>
      <div className="tnum mt-2 flex justify-between text-[13px] text-muted" aria-hidden="true">
        <span>{series.years[0]}</span>
        <span>{Math.round((series.years[0] + series.years[n - 1]) / 2)}</span>
        <span>{series.years[n - 1]}</span>
      </div>
      <Legend limit={meta.stripes_limit} />
    </div>
  )
}

function Legend({ limit }: { limit: number }) {
  const steps = [-1, -0.5, 0, 0.5, 1]
  return (
    <div className="mt-4 flex items-center gap-3 text-[13px] text-muted" aria-hidden="true">
      <span>lebih adem</span>
      <div className="flex h-3 w-40 overflow-hidden rounded-sm">
        {Array.from({ length: 20 }, (_, k) => (
          <div key={k} className="flex-1" style={{ background: stripeColor(((k + 0.5) / 20 - 0.5) * 2 * limit, limit) }} />
        ))}
      </div>
      <span>lebih panas</span>
      <span className="tnum hidden sm:inline">
        ({steps.map((s) => signed(s * limit, 1)).join(' / ')} °C)
      </span>
    </div>
  )
}

function HotDaysChart({ series, selectedYear, onYear, valueText }: ChartProps) {
  const [ref, width] = useElementWidth<HTMLDivElement>(360)
  const height = width < 500 ? 240 : 320
  const m = { top: 24, right: 8, bottom: 26, left: 34 }
  const { onKeyDown, onPointer, idx } = yearControls(series.years, selectedYear, onYear)

  const { x, y, ticks } = useMemo(() => {
    const max = Math.max(...series.hot_days, series.base.hot_days)
    const x = scaleBand<number>().domain(series.years).range([m.left, width - m.right]).paddingInner(0.18)
    const y = scaleLinear().domain([0, max * 1.08]).nice().range([height - m.bottom, m.top])
    return { x, y, ticks: y.ticks(4) }
  }, [series, width, height, m.left, m.right, m.top, m.bottom])

  const labelYears = new Set([series.years[0], series.years[series.years.length - 1]])
  const maxYear = series.years[series.hot_days.indexOf(Math.max(...series.hot_days))]
  labelYears.add(maxYear)

  return (
    <div ref={ref} className="mt-8 w-full">
      <div
        role="slider"
        tabIndex={0}
        aria-label={`Hari panas per tahun di ${series.capital}. Pakai panah kiri dan kanan untuk pilih tahun.`}
        aria-valuemin={series.years[0]}
        aria-valuemax={series.years[series.years.length - 1]}
        aria-valuenow={selectedYear}
        aria-valuetext={valueText(idx)}
        onKeyDown={onKeyDown}
        className="rounded-md"
        data-testid="hotdays"
      >
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block max-w-full touch-pan-y" aria-hidden="true">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.left} x2={width - m.right} y1={y(t)} y2={y(t)} stroke="#d9d3c9" strokeWidth={1} />
              <text x={m.left - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="#6e6e73" className="tnum">
                {t}
              </text>
            </g>
          ))}
          <rect
            x={m.left}
            y={m.top}
            width={width - m.left - m.right}
            height={height - m.top - m.bottom}
            fill="transparent"
            onPointerMove={(e) => onPointer(e as unknown as React.PointerEvent<HTMLElement>)}
            onPointerDown={(e) => onPointer(e as unknown as React.PointerEvent<HTMLElement>)}
          />
          {series.years.map((yr, k) => {
            const v = series.hot_days[k]
            const above = v > series.base.hot_days
            const sel = k === idx
            return (
              <g key={yr} pointerEvents="none">
                <rect
                  x={x(yr)}
                  y={y(v)}
                  width={x.bandwidth()}
                  height={Math.max(0, y(0) - y(v))}
                  fill={above ? '#e4572e' : '#2e86ab'}
                  opacity={sel ? 1 : above ? 0.85 : 0.55}
                  rx={1}
                />
                {sel && <rect x={(x(yr) ?? 0) - 2} y={m.top - 6} width={x.bandwidth() + 4} height={y(0) - m.top + 6} fill="none" stroke="#1d1d1f" strokeWidth={1.5} />}
                {labelYears.has(yr) && (
                  <text x={(x(yr) ?? 0) + x.bandwidth() / 2} y={height - 8} textAnchor="middle" fontSize={11} fill="#6e6e73" className="tnum">
                    {yr}
                  </text>
                )}
              </g>
            )
          })}
          <line
            x1={m.left}
            x2={width - m.right}
            y1={y(series.base.hot_days)}
            y2={y(series.base.hot_days)}
            stroke="#1d1d1f"
            strokeDasharray="4 4"
            strokeWidth={1.2}
            pointerEvents="none"
          />
          <text x={m.left + 4} y={y(series.base.hot_days) - 6} fontSize={12} fill="#1d1d1f" className="tnum" pointerEvents="none">
            rata-rata 1981-2010: {num(series.base.hot_days, 0)} hari
          </text>
        </svg>
      </div>
    </div>
  )
}
