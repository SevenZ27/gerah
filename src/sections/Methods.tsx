import { num, signed } from '../lib/format'
import type { CitySummary, Meta } from '../lib/types'

interface Props {
  meta: Meta
  cities: CitySummary[]
}

export function Methods({ meta, cities }: Props) {
  const [p0, p1] = meta.period
  const [b0, b1] = meta.base_period
  const flagged = cities.filter((c) => c.suspicious_step)
  return (
    <section id="metode" className="bg-paper-deep px-5 py-16 md:px-10 md:py-24" aria-labelledby="metode-title">
      <div className="mx-auto max-w-[760px] text-[16px] leading-relaxed">
        <p className="text-[13px] font-semibold tracking-wide text-hot-ink uppercase">Metode dan batasan</p>
        <h2 id="metode-title" className="mt-2 text-[30px] leading-tight font-semibold tracking-[-0.02em] md:text-[40px]">
          Dari mana angkanya, dan apa yang ga bisa dia bilang.
        </h2>

        <h3 className="mt-10 text-[20px] font-semibold">Datanya</h3>
        <p className="mt-2">
          Suhu harian {p0}-{p1} diambil dari NASA POWER (Daily API {meta.api_version}), parameter T2M_MAX (suhu maksimum harian 2 meter di atas
          tanah) dan T2M (suhu rata-rata harian). Di balik POWER ada reanalisis MERRA-2. Satu titik per ibu kota provinsi, diambil
          {' '}{meta.accessed}. Snapshot baru memakai Local Solar Time (LST). Pipeline memverifikasi hash, unit, koordinat, dan seluruh tanggal:
          16.436 hari per lokasi tanpa nilai kosong pada kedua variabel. Nilai fill atau non-finite membuat build gagal.
          Yang ditampilkan adalah suhu udara, bukan heat index atau suhu terasa.
        </p>
        <p className="mt-3">
          Daftar 38 ibu kota provinsi diambil dari halaman KPU Kabupaten Lanny Jaya, lalu dicek silang dengan undang-undang di JDIH BPK untuk
          empat provinsi baru di Papua dan Kalimantan Selatan. Hasilnya ada satu koreksi: halaman KPU masih menulis Banjarmasin, padahal UU No. 8
          Tahun 2022 memindahkan ibu kota Kalimantan Selatan ke Banjarbaru. Koordinat kota dari Open-Meteo Geocoding API (basis data GeoNames).
          Semua URL sumbernya tercatat di <code>pipeline/cities.csv</code>.
        </p>

        <h3 className="mt-10 text-[20px] font-semibold">Kenapa acuannya {b0}-{b1}, bukan 1961-1990</h3>
        <p className="mt-2">
          Data POWER harian baru tersedia mulai 1981, jadi 1961-1990 memang tidak bisa dihitung. {b0}-{b1} adalah periode normal iklim 30 tahun
          yang lengkap ada di data ini. Baseline memengaruhi angka anomali dan ambang hari panas.
          Perbedaan terhadap baseline 1961-1990 belum dihitung untuk kota-kota dalam proyek ini.
        </p>

        <h3 className="mt-10 text-[20px] font-semibold">Cara hitungnya</h3>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li>
            <strong className="font-semibold">Garis-garis tahun</strong> meniru warming stripes karya Ed Hawkins (#ShowYourStripes). Bedanya,
            variabel di sini rata-rata suhu maksimum harian per tahun dikurangi rata-ratanya di {b0}-{b1}. Warnanya dari palet ColorBrewer RdBu
            dan skalanya dikunci ±{num(meta.stripes_limit, 2)} °C untuk semua kota (persentil 99 dari semua anomali), jadi warna yang sama berarti
            angka yang sama.
          </li>
          <li>
            <strong className="font-semibold">Hari panas</strong> mengikuti konsep indeks TX90p dari ETCCDI: hari yang suhu maksimumnya di atas
            persentil 90 untuk tanggal kalender itu di {b0}-{b1}, dengan jendela 5 hari di sekitar tanggalnya. Untuk tahun di dalam periode acuan
            dipakai bootstrap dengan mengganti tahun sebelum menghitung ulang ambang. Tanggal 29 Februari memakai
            ambang 28 Februari; jendela pada ujung baseline hanya memakai hari yang tersedia. Persentil memakai metode tipe 8.
            Angka berupa jumlah hari ekuivalen, boleh pecahan di baseline, bukan persentase TX90p standar.
          </li>
          <li>
            <strong className="font-semibold">Tren</strong> pakai Sen's slope (median dari semua kemiringan antar pasangan tahun), dengan rentang
            keyakinan 95% memakai endpoint diskret SciPy, dan uji Mann-Kendall dua sisi dengan koreksi nilai kembar. Interval ini mengasumsikan
            independensi residual. Sen's slope lebih tahan sama tahun ekstrem
            dibanding regresi linear biasa, dan tidak butuh asumsi data normal. Kota dengan p ≥ 0,05 ditulis "belum jelas secara statistik".
          </li>
          <li>
            <strong className="font-semibold">Kalimat personal</strong> membandingkan rata-rata 10 tahun sekitar tahun lahir (5 tahun sebelum
            sampai 4 tahun sesudah) dengan 10 tahun terakhir ({meta.recent_window[0]}-{meta.recent_window[1]}). Kalau jendela tahun lahir kepotong
            awal data {p0}, yang dipakai sisanya, minimal 5 tahun.
          </li>
          <li>Pipeline memakai NumPy, SciPy, dan pyMannKendall. Perhitungan diperiksa dengan data sintetis, implementasi pembanding, dan simulasi untuk melihat batas metodenya.</li>
        </ul>

        <h3 className="mt-10 text-[20px] font-semibold">Batasan</h3>
        <ul className="mt-2 list-disc space-y-2 pl-5">
          <li>
            <strong className="font-semibold">Grid kasar.</strong> MERRA-2 punya resolusi sekitar 0,5° × 0,625°, kira-kira 50 km. Satu nilai
            mewakili kotak seluas itu, termasuk laut dan pegunungan di sekitarnya, bukan titik di tengah kota.
          </li>
          <li>
            <strong className="font-semibold">Tidak menangkap pulau panas perkotaan.</strong> Aspal, beton, dan AC bikin pusat kota lebih panas
            dari sekitarnya. Grid 50 km tidak melihat efek itu, jadi suhu yang kamu rasain di jalan bisa lebih tinggi dari angka di sini.
          </li>
          <li>
            <strong className="font-semibold">Bukan data stasiun BMKG.</strong> Angka di sini tidak akan sama persis dengan catatan stasiun
            cuaca di kotamu.
          </li>
          <li>
            <strong className="font-semibold">Reanalisis, bukan pengukuran langsung.</strong> MERRA-2 adalah model cuaca yang terus dikoreksi
            pakai pengamatan satelit, balon, dan stasiun. Kalau jenis pengamatan yang masuk ke model berubah, datanya bisa ikut melompat walau
            cuacanya tidak berubah.
            {flagged.length > 0 && (
              <>
                {' '}
                Diagnostik pada kedua arah perubahan:{' '}
                {flagged.map((c, i) => (
                  <span key={c.slug}>
                    {i > 0 && ', '}
                    {c.capital} berubah sekitar {c.change_point.first_year_after} ({signed(c.change_point.shift, 1)} °C, uji Pettitt p ={' '}
                    {num(c.change_point.p, 5)})
                  </span>
                ))}
                . Tren bertahap juga bisa memicu uji ini. Hasilnya perlu diperiksa dengan sumber independen. Uji Pettitt mendeteksi perubahan pola,
                tetapi tidak menentukan apakah penyebabnya perubahan iklim atau perubahan pada data reanalisis.
              </>
            )}
          </li>
          <li>
            P-value pada ranking adalah uji awal tanpa koreksi autokorelasi atau multiple testing. Pemeriksaan sensitivitas tersedia di bawah;
            hasil signifikan tetap bergantung pada asumsi statistik, bukan kepastian perubahan iklim.
          </li>
          <li>Tidak ada prediksi masa depan, dan halaman ini tidak menjelaskan kenapa satu kota lebih cepat panas dari kota lain.</li>
          <li>Gelas es teh di pembuka cuma ilustrasi, bukan data. Datanya ada di garis warna dan angka.</li>
        </ul>

        {meta.validation_summary && <div className="mt-10">
          <h3 className="text-[20px] font-semibold">Validasi dan sensitivitas</h3>
          <p className="mt-2">
            Pada 38 uji tren Tmax, jumlah tren memanas yang melewati ambang 0,05 menjadi{' '}
            {meta.validation_summary.tmax.raw_bh_q.positive} dengan koreksi BH dan{' '}
            {meta.validation_summary.tmax.raw_by_q.positive} dengan BY. Dengan penyesuaian autokorelasi Hamed–Rao (lag 1–3) lalu BY,
            jumlahnya {meta.validation_summary.tmax.hr_lag3_by_q.positive};{' '}
            {meta.validation_summary.tmax.hr_lag3_by_q.unavailable} lokasi tidak memiliki hasil koreksi yang valid dan tidak dihitung sebagai signifikan.
            Ini analisis sensitivitas, bukan jaminan bahwa semua asumsi terpenuhi.
            Simulasi menunjukkan koreksi autokorelasi belum selalu mencapai tingkat kesalahan nominal pada series yang berkorelasi kuat.
          </p>
          <p className="mt-3">
            <a className="underline" href={`${import.meta.env.BASE_URL}data/validation.json`}>Hasil validasi per kota (JSON)</a>
            {' · '}<a className="underline" href={`${import.meta.env.BASE_URL}data/provenance.json`}>Asal-usul snapshot dan hash</a>
            {' · '}<a className="underline" href={`${import.meta.env.BASE_URL}data/build-manifest.json`}>Manifest build</a>
          </p>
        </div>}
        <h3 className="mt-10 text-[20px] font-semibold">Sumber dan kredit</h3>
        <ul className="mt-2 space-y-2 text-[15px]">
          <li>
            The data was obtained from National Aeronautics and Space Administration (NASA) Langley Research Center's Prediction Of Worldwide
            Energy Resources (POWER) project funded through the NASA Earth Science Division. Daily API {meta.api_version}, accessed {meta.accessed}.
            power.larc.nasa.gov
          </li>
          <li>Warming stripes: Ed Hawkins, University of Reading, showyourstripes.info</li>
          <li>Indeks TX90p: ETCCDI, etccdi.pacificclimate.org</li>
          <li>Koordinat: Open-Meteo Geocoding API (open-meteo.com), data GeoNames (CC BY 4.0)</li>
          <li>Warna: ColorBrewer RdBu, Cynthia Brewer</li>
          <li>Ibu kota provinsi: KPU Kab. Lanny Jaya dan JDIH BPK (UU No. 8, 14, 15, 16, 17, dan 29 Tahun 2022)</li>
        </ul>
      </div>
    </section>
  )
}
