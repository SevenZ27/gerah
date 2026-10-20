import { num, pValue, signed } from '../lib/format'
import type { CitySummary, Meta } from '../lib/types'

interface Props {
  cities: CitySummary[]
  meta: Meta
  slug: string
  onCity: (slug: string) => void
}

export function Ranking({ cities, meta, slug, onCity }: Props) {
  const maxAbs = Math.max(...cities.map((c) => Math.max(Math.abs(c.trend_tmax.ci_low), Math.abs(c.trend_tmax.ci_high))))
  const pct = (v: number) => 50 + (v / maxAbs) * 50
  return (
    <section id="ranking" className="px-5 py-16 md:px-10 md:py-24" aria-labelledby="ranking-title">
      <div className="mx-auto max-w-[1100px]">
        <p className="text-[13px] font-semibold tracking-wide text-hot-ink uppercase">Kota yang paling cepat memanas</p>
        <h2 id="ranking-title" className="mt-2 max-w-[24ch] text-[30px] leading-tight font-semibold tracking-[-0.02em] md:text-[44px]">
          {meta.n_significant_warming} dari {meta.n_cities} kota punya tren memanas dengan p &lt; 0,05 pada uji awal.
        </h2>
        <p className="mt-3 max-w-[62ch] text-[17px] leading-relaxed text-muted">
          Laju perubahan suhu maksimum harian rata-rata per dekade, {meta.period[0]}-{meta.period[1]}, pakai Sen's slope. Garis tipis itu rentang
          keyakinan 95% dengan asumsi independensi residual. Kota yang ditandai <span className="font-medium text-ink">belum jelas</span> punya p ≥ 0,05 di uji Mann-Kendall, jadi
          trennya belum bisa dibedakan dari naik turun biasa. Klik nama kota untuk pindah ke kota itu.
        </p>

        <div className="tnum mt-8 flex justify-between gap-2 text-[13px] text-muted md:ml-[19rem] md:mr-[8rem]" aria-hidden="true">
          <span>{signed(-maxAbs, 2)} °C</span><span>0</span><span>{signed(maxAbs, 2)} °C / dekade</span>
        </div>
        <ol className="mt-2 divide-y divide-line border-y border-line" data-testid="ranking">
          {cities.map((c) => {
            const t = c.trend_tmax
            const active = c.slug === slug
            return (
              <li key={c.slug} className={active ? 'bg-white/80' : ''}>
                <button
                  type="button"
                  onClick={() => onCity(c.slug)}
                  aria-current={active ? 'true' : undefined}
                  className="grid w-full grid-cols-[2rem_1fr_auto] items-center gap-x-3 px-2 py-2.5 text-left hover:bg-white/60 md:grid-cols-[2.5rem_14rem_1fr_7rem] md:gap-x-5"
                  aria-label={`${c.rank}. ${c.capital}, ${signed(t.per_decade, 2)} derajat per dekade, ${pValue(t.p)}${t.significant ? '' : ', belum jelas secara statistik'}${c.suspicious_step ? ', periksa perubahan pola' : ''}`}
                >
                  <span className="tnum text-[14px] text-muted">{c.rank}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-[16px] font-medium">{c.capital}</span>
                    <span className="block truncate text-[12px] text-muted">
                      {c.province}
                      {!t.significant && ' · belum jelas'}
                      {c.suspicious_step && ' · cek data'}
                    </span>
                  </span>
                  <span className="relative col-span-3 order-last mt-1.5 h-4 md:order-none md:col-span-1 md:mt-0" aria-hidden="true">
                    <span className="absolute inset-y-0 left-1/2 w-px bg-muted/50" />
                    <span
                      className="absolute top-1/2 h-px -translate-y-1/2 bg-ink/40"
                      style={{ left: `${pct(t.ci_low)}%`, width: `${pct(t.ci_high) - pct(t.ci_low)}%` }}
                    />
                    <span
                      className="absolute top-1/2 h-3 -translate-y-1/2 rounded-full"
                      style={{
                        left: `${Math.min(pct(0), pct(t.per_decade))}%`,
                        width: `${Math.abs(pct(t.per_decade) - pct(0))}%`,
                        background: t.per_decade >= 0 ? '#e4572e' : '#2e86ab',
                        opacity: t.significant ? 1 : 0.35,
                      }}
                    />
                  </span>
                  <span className={`tnum text-right text-[15px] ${t.significant ? 'font-semibold' : 'text-muted'}`}>{signed(t.per_decade, 2)} °C</span>
                </button>
              </li>
            )
          })}
        </ol>
        <p className="mt-4 text-[14px] leading-relaxed text-muted">
          Satuan: °C per 10 tahun. Nol ada di garis tengah. Hati-hati, ini 38 uji sekaligus, jadi satu atau dua kota bisa lolos p &lt; 0,05 cuma
          karena kebetulan. {meta.suspicious_step.length > 0 &&
            `Kota bertanda "cek data" (${cities.filter((c) => c.suspicious_step).map((c) => c.capital).join(', ')}) ditandai uji perubahan pola pada kedua arah. Ini bukan bukti data salah; tren bertahap juga dapat memicunya. Lihat bagian metode.`}
        </p>
        <p className="sr-only">Nilai terbesar dan terkecil di grafik: {num(maxAbs, 2)} °C per dekade.</p>
      </div>
    </section>
  )
}
