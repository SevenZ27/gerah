# Kontrak data Gerah

Versi kontrak: 1, cakupan tetap 1981–2025 dan 38 ibu kota provinsi.

## Grain dan satuan

- Raw: satu lokasi grid × satu tanggal harian; `T2M_MAX` dan `T2M` dalam °C. Lokasi grid mewakili area sekitar koordinat ibu kota, bukan pengukuran suhu jalan.
- Ekspor series: satu kota × satu tahun. `tmax_mean` dan `tmean_mean` adalah rata-rata tahunan dari nilai harian; `tmax_highest` maksimum tahunan dari Tmax; `anomaly_tmax` selisih terhadap baseline 1981–2010.
- `hot_days` adalah jumlah hari ekuivalen di atas ambang kalender persentil 90. Nilai tahun baseline boleh pecahan karena rata-rata bootstrap; bukan jumlah kejadian individual yang pasti bulat, persentase TX90p standar, ataupun indikator bahaya kesehatan.
- Trend suhu menggunakan °C/dekade; trend hari panas menggunakan hari/dekade. P-value ekspor saat ini belum dikoreksi autokorelasi/multiple testing.

## Pemeriksaan

Frontend menolak slug respons yang berbeda, tahun tidak berurutan/kurang, panjang array berbeda, angka non-finite, jumlah kota atau identifier duplikat, serta metadata penting yang tidak sesuai. Fetch dibatasi 15 detik; kegagalan tidak disimpan permanen di cache.

Pipeline memperlakukan nilai fill dan non-finite sebagai missing. Validasi kelengkapan menolak tanggal duplikat, NaT, dan timestamp bukan tanggal harian. Build tetap harus memeriksa kelengkapan semua tanggal/variabel sebelum menghasilkan ekspor.

## Snapshot dan reproduksi tahap dua

Snapshot baru diambil 20 Oktober 2026 dari NASA POWER v2.10.0 dengan query eksplisit LST. Raw historis v2.9.7 belum ditemukan. Setiap canonical JSON memiliki SHA-256, query, retrieval UTC timestamp, header API, geometry, unit, dan catatan provenance. Koordinat respons diperiksa terhadap query; koordinat tersebut bukan bukti identitas sel grid.

624.568 lokasi-hari / 1.249.136 nilai suhu lolos pemeriksaan kalender lengkap, finite values, rentang suhu, serta Tmean ≤ Tmax. Tidak ada imputasi atau penghapusan kota. Tanggal duplikat, missing, parameter/units salah, dan hash yang berubah ditolak.

Bootstrap mengganti tahun sebelum membentuk jendela lima hari. Kalender ambang menghilangkan 29 Februari; hari itu memakai ambang 28 Februari saat menghitung jumlah hari. Ujung baseline memakai jendela parsial. Persentil memakai Hyndman–Fan tipe 8. Konvensi ini disebut TX90p-style count; tidak diklaim identik dengan seluruh implementasi indeks standar.

Ekspor suhu dibulatkan dua desimal dan hari panas satu desimal dengan Python round(float). Statistik/FDR dihitung dari nilai presisi penuh sebelum pembulatan. Nilai p tidak dibulatkan sebelum koreksi. Tau merupakan tau-a. Interval Sen menggunakan endpoint SciPy dan belum terkoreksi autokorelasi.

P-value ranking tetap uji awal yang eksploratif. BH/BY dan Hamed–Rao lag 1 serta 3 tersedia pada validation.json. Hasil Hamed–Rao dengan varians nonpositif disimpan sebagai null/unavailable. Slot tetap dipertahankan sebagai non-rejection saat menjaga ukuran keluarga 38; nilainya tidak ditampilkan seolah p-value valid. FDR dilaporkan per variabel, bukan kontrol gabungan 114 uji.

Pettitt pada raw dan residual dicatat untuk kedua arah perubahan. Flag raw p < 0,05 tidak menghapus kota, tidak membuktikan kesalahan data, dan tidak menjelaskan penyebab perubahan. Diagnostik ini juga dapat bereaksi pada tren bertahap.

build-manifest.json memuat hash semua ekspor, raw, source pipeline, daftar kota, rencana analisis, lockfile, dan versi runtime. Seluruh kota selesai dihitung sebelum ekspor dipromosikan; tiap file diganti secara atomik dan manifest ditulis terakhir. Satu transaksi atomik lintas semua file tidak dijamin; deployment sebaiknya selalu memakai hasil build yang lengkap dan terverifikasi.
