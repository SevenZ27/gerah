# Rencana validasi tahap dua

Ditulis sebelum hasil snapshot baru dihitung. Cakupan 38 lokasi, 1981–2025. Hasil tetap eksploratif, bukan atribusi perubahan iklim atau validasi pengukuran stasiun.

- Raw: verifikasi hash, query, unit, koordinat, LST, kalender lengkap, finite values, dan Tmean ≤ Tmax. Snapshot baru dibedakan dari pemulihan arsip historis.
- Bootstrap: ganti tahun pada data mentah baseline sebelum membangun kembali jendela lima hari. Pertahankan konvensi Gerah: kalender tanpa 29 Februari untuk ambang, 29 Februari memakai ambang 28 Februari, endpoint baseline memiliki jendela parsial, persentil Hyndman–Fan tipe 8, strict greater-than. Hasil berupa jumlah hari, bukan persentase TX90p standar.
- Pembanding bootstrap: implementasi loop yang terpisah untuk pooling kalender dan rumus quantile tipe 8; kasus sintetis dan seluruh tahun satu kota nyata. Prinsip penggantian tahun dibandingkan dengan dokumentasi xclim, tanpa mengklaim kesetaraan seluruh konvensi kalender xclim.
- Sen/Mann–Kendall: bandingkan score, tie variance, p dan slope dengan pyMannKendall 1.4.3. Confidence interval memakai endpoint diskret SciPy; tetap bersyarat pada independensi, bukan interval terkoreksi autokorelasi. Tau yang disimpan adalah tau-a.
- Autokorelasi: korelasi lag-1 rank residual setelah detrending Sen, dan sensitivitas Hamed–Rao dengan maksimum lag 1 serta 3 yang ditetapkan di muka. Tidak memilih metode berdasarkan jumlah hasil signifikan.
- Multiple testing: tiga keluarga terpisah, masing-masing 38 lokasi untuk Tmax, Tmean, dan hari panas. Laporkan BH dan BY pada raw/HR1/HR3. Tidak membuat klaim FDR gabungan seluruh 114 uji. BY mengatasi ketergantungan antaruji hanya jika p-value dasarnya valid.
- Perubahan pola: Pettitt raw dan residual yang sudah detrended, kedua arah. Flag raw p < 0,05 adalah diagnostik eksploratif, tidak menetapkan data salah dan tidak dipakai untuk menghapus kota.
- Sensitivitas: slope setelah satu residual terbesar dihilangkan dan slope subperiode 2000–2025; keduanya hanya pembanding, tidak mengubah analisis utama. Subperiode menjawab pertanyaan periode berbeda.
- Pisahkan perubahan akibat refresh sumber dari perubahan algoritme: ekspor historis vs algoritme lama pada snapshot baru; algoritme lama vs baru pada snapshot yang sama.
- Build dua kali dari snapshot yang sama; hash seluruh output numerik harus identik. Tidak ada pemutakhiran jaringan saat rebuild.

Keputusan penanganan kegagalan saat eksekusi: pembanding Hamed–Rao menghasilkan varians nonpositif pada setidaknya satu series hari panas. Hasil tersebut disimpan sebagai unavailable/null, tidak dipaksa menjadi signifikan atau p-value valid. Untuk menjaga ukuran keluarga, koreksi FDR memasukkan slot tersebut sebagai non-rejection (placeholder 1 secara internal); adjusted result yang dipublikasikan tetap null. Tidak menghitungnya sebagai hasil yang stabil lintas metode.

Referensi:

- [NASA Daily API dan LST](https://power.larc.nasa.gov/docs/services/api/temporal/daily/)
- [xclim bootstrap: replace year, recompute percentiles](https://xclim.readthedocs.io/en/stable/_modules/xclim/core/bootstrapping.html)
- [SciPy Theil–Sen](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.theilslopes.html)
- [pyMannKendall](https://github.com/mmhs013/pyMannKendall)
- [SciPy FDR, BH dan BY](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.false_discovery_control.html)
