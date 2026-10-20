import { useId, useMemo, useState } from 'react'
import { num, signed } from '../lib/format'
import { nearestCity } from '../lib/geo'
import { birthYearRange, personalComparison } from '../lib/stats'
import type { CitySummary, Series } from '../lib/types'

interface Props {
  cities: CitySummary[]
  slug: string
  onCity: (slug: string) => void
  birthYear: number
  onBirthYear: (y: number) => void
  series: Series | null
  failed?: boolean
}

export function YourCity({ cities, slug, onCity, birthYear, onBirthYear, series, failed }: Props) {
  const cityId = useId()
  const yearId = useId()
  const [geoMsg, setGeoMsg] = useState('')
  const sorted = useMemo(() => [...cities].sort((a, b) => a.capital.localeCompare(b.capital, 'id')), [cities])
  const city = cities.find((c) => c.slug === slug)!

  const years = series?.years ?? []
  const [lo, hi] = years.length ? birthYearRange(years) : [1981, 2011]
  const personal = series ? personalComparison(series, birthYear) : null

  const locate = () => {
    if (!('geolocation' in navigator)) {
      setGeoMsg('Browser ini ga bisa kasih lokasi. Pilih kotanya manual aja ya.')
      return
    }
    setGeoMsg('Minta izin lokasi...')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { city: near, km } = nearestCity(pos.coords.latitude, pos.coords.longitude, cities)
        onCity(near.slug)
        setGeoMsg(`Ibu kota provinsi terdekat: ${near.capital}, sekitar ${num(km, 0)} km. Lokasimu cuma dihitung di browser ini, ga dikirim ke mana-mana.`)
      },
      () => setGeoMsg('Lokasi ga bisa dipakai. Pilih kotanya manual aja ya.'),
      { timeout: 10000, maximumAge: 600000 },
    )
  }

  return (
    <section id="kota" className="scroll-mt-16 px-5 pt-20 pb-16 md:px-10 md:pt-28" aria-labelledby="kota-title">
      <div className="mx-auto max-w-[1100px]">
        <p className="text-[13px] font-semibold tracking-wide text-hot-ink uppercase">Kotamu</p>
        <h2 id="kota-title" className="mt-2 max-w-[20ch] text-[34px] leading-[1.08] font-semibold tracking-[-0.025em] md:text-[52px]">
          Sekarang giliran kotamu dan tahun kamu lahir.
        </h2>

        <div className="mt-8 grid gap-5 md:grid-cols-2 md:gap-8">
          <div>
            <label htmlFor={cityId} className="block text-[15px] font-medium">
              Ibu kota provinsi
            </label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <select
                id={cityId}
                value={slug}
                onChange={(e) => onCity(e.target.value)}
                className="h-12 w-full rounded-xl border border-line bg-white px-3 text-[17px] sm:flex-1"
                data-testid="city-select"
              >
                {sorted.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.capital} ({c.province})
                  </option>
                ))}
              </select>
              <button type="button" onClick={locate} className="h-12 rounded-xl border border-ink/80 px-4 text-[15px] font-medium hover:bg-ink hover:text-paper">
                Pakai lokasiku
              </button>
            </div>
            <p className="mt-2 min-h-[1.5em] text-[14px] text-muted" aria-live="polite">
              {geoMsg}
            </p>
          </div>

          <div>
            <label htmlFor={yearId} className="flex items-baseline justify-between text-[15px] font-medium">
              <span>Tahun lahirmu</span>
              <span className="tnum text-[28px] font-semibold tracking-tight">{birthYear}</span>
            </label>
            <input
              id={yearId}
              type="range"
              min={lo}
              max={hi}
              step={1}
              value={birthYear}
              onChange={(e) => onBirthYear(Number(e.target.value))}
              className="mt-2 w-full"
              data-testid="birth-year"
            />
            <div className="tnum flex justify-between text-[13px] text-muted">
              <span>{lo}</span>
              <span>{hi}</span>
            </div>
          </div>
        </div>

        <div className="mt-10 rounded-3xl bg-white/70 p-6 ring-1 ring-line md:p-10" aria-live="polite" data-testid="personal">
          {personal && series ? (
            <>
              <p className="text-[22px] leading-snug tracking-[-0.01em] text-balance md:text-[32px]">
                Dibanding rata-rata {personal.birth[0]}-{personal.birth[1]} (sekitar kamu lahir), suhu maksimum harian di{' '}
                <strong className="font-semibold">{city.capital}</strong> pada {personal.recent[0]}-{personal.recent[1]}{' '}
                {Math.abs(personal.deltaTmax) < 0.05 ? (
                  <strong className="font-semibold">hampir sama</strong>
                ) : (
                  <strong className={personal.deltaTmax > 0 ? 'font-semibold text-hot-ink' : 'font-semibold text-cool-ink'} data-testid="delta-tmax">
                    {num(Math.abs(personal.deltaTmax), 1)} °C lebih {personal.deltaTmax > 0 ? 'tinggi' : 'rendah'}
                  </strong>
                )}
                , dan hari panasnya{' '}
                {Math.abs(personal.deltaHot) < 0.5 ? (
                  <strong className="font-semibold">hampir sama</strong>
                ) : (
                  <strong className={personal.deltaHot > 0 ? 'font-semibold text-hot-ink' : 'font-semibold text-cool-ink'} data-testid="delta-hot">
                    {personal.deltaHot > 0 ? 'nambah' : 'berkurang'} {num(Math.abs(personal.deltaHot), 0)} hari per tahun
                  </strong>
                )}
                .
              </p>
              <dl className="tnum mt-6 grid grid-cols-2 gap-4 border-t border-line pt-5 text-[14px] md:grid-cols-4">
                <Stat label={`Suhu maks. ${personal.birth[0]}-${personal.birth[1]}`} value={`${num(personal.tmaxThen, 1)} °C`} />
                <Stat label={`Suhu maks. ${personal.recent[0]}-${personal.recent[1]}`} value={`${num(personal.tmaxNow, 1)} °C`} />
                <Stat label={`Hari panas ${personal.birth[0]}-${personal.birth[1]}`} value={`${num(personal.hotThen, 0)} hari`} />
                <Stat label={`Hari panas ${personal.recent[0]}-${personal.recent[1]}`} value={`${num(personal.hotNow, 0)} hari`} />
              </dl>
              <p className="mt-5 text-[14px] leading-relaxed text-muted">
                Pakai rata-rata 10 tahun, bukan satu tahun, supaya ga kebawa tahun El Nino atau La Nina.
                {personal.clipped && ` Data baru mulai ${years[0]}, jadi jendela tahun lahirmu dipotong jadi ${personal.birth[0]}-${personal.birth[1]}.`}{' '}
                Tahun lahir yang bisa dipilih {lo}-{hi}: jendelanya minimal 5 tahun dan ga boleh numpuk sama {personal.recent[0]}-{personal.recent[1]}.
                Tren jangka panjang {city.capital}: {signed(city.trend_tmax.per_decade, 2)} °C per dekade
                {city.trend_tmax.significant ? '.' : ', belum jelas secara statistik.'}
              </p>
              {city.suspicious_step && (
                <p className="mt-4 rounded-xl bg-paper-deep p-4 text-[14px] leading-relaxed" data-testid="step-warning">
                  <strong className="font-semibold">Periksa pola {city.capital}.</strong> Uji Pettitt menandai perubahan sekitar{' '}
                  {city.change_point.first_year_after} (rata-rata sesudahnya {signed(city.change_point.shift, 1)} °C).
                  Tren bertahap juga bisa memicu hasil ini. Penyebabnya belum dipastikan; ini bukan bukti data salah. Detailnya di bagian metode.
                </p>
              )}
            </>
          ) : (
            <p className="text-muted">{failed ? 'Angka kota belum tersedia. Gunakan tombol coba lagi di bawah.' : 'Memuat data kota...'}</p>
          )}
        </div>
      </div>
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="mt-0.5 text-[20px] font-semibold tracking-tight">{value}</dd>
    </div>
  )
}
