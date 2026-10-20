# Tahap 3 — UX, visualisasi, dan sonifikasi

Selesai secara lokal pada 21 Oktober 2026. Identitas warna, tipografi, data, dan alur cerita Gerah dipertahankan. Tahap ini belum dideploy.

## Perubahan

- Navigasi bagian tetap terlihat setelah pembuka: pilih kota, grafik, hari panas, perbandingan, audio, dan metode. Target tautan memiliki jarak atas agar judul tidak tertutup navigasi.
- Grafik mempunyai slider tahun dengan target sentuh yang lebih besar, tombol tahun terpanas/teradem, dan tautan menuju audio. Tahun pilihan tetap tersimpan ketika berpindah bagian atau memilih kota dari ranking.
- Ranking menampilkan batas numerik dan titik nol untuk membaca skala laju perubahan. Label aksesibilitas penanda Pettitt menyebut perubahan pola, bukan menganggap data salah.
- Tabel tahunan dapat difokuskan dengan keyboard dan digulir di wilayahnya sendiri.
- SVG hari panas menyesuaikan lebar wadah saat ukuran layar berubah, termasuk selama ResizeObserver memperbarui pengukuran.
- Audio menyediakan jeda/lanjut, pemilihan tahun mulai, volume, dan keadaan senyap. Volume berubah dengan transisi gain singkat. Pemilihan tahun menghentikan playback; Putar memulai dari tahun itu. Setelah selesai, Putar lagi kembali ke awal.
- Pergantian kota menutup konteks audio lama dan mereset caption. Penyelesaian callback lama tidak boleh mengubah player yang lebih baru. Audio juga tetap berhenti ketika halaman disembunyikan.
- Caption visual mengikuti tiap nada. Pengumuman screen reader hanya menyampaikan status, sehingga perubahan setiap 0,28 detik tidak memenuhi antrean pembacaan.
- Penjelasan audio menyatakan bahwa suara adalah pemetaan anomali suhu ke nada, bukan rekaman cuaca. Skala nada dan pemetaan data tetap sama.

## Hasil verifikasi

| Pemeriksaan | Hasil |
| --- | --- |
| TypeScript / build produksi lokal | Lulus |
| Tes frontend | 20 lulus |
| Playwright | 24 lulus: 12 desktop, 12 mobile |
| Lint | Lulus |
| Pemeriksaan diff whitespace | Lulus |
| Hash ekspor data tahap 2 | Seluruh 41 file cocok |

Desktop diuji pada 1440 × 900. Mobile diuji dengan Chromium dalam emulasi perangkat sentuh pada 375 × 812; perpindahan ukuran ke lebar 320 dan 768 juga diperiksa. Pemeriksaan pertama menemukan overflow sementara saat SVG masih memakai ukuran layar sebelumnya. Setelah perbaikan, seluruh tes konfirmasi lulus. Screenshot grafik dan audio desktop/mobile diperiksa secara visual.

Tes audio menggunakan AudioContext asli dan AnalyserNode: keluaran senyap pada volume nol dan memiliki amplitudo nonnol ketika volume dinaikkan. Tes juga memeriksa suspend/resume, caption yang berhenti saat jeda, pemilihan tahun 2024 hingga selesai, pemutaran ulang, serta penutupan konteks ketika kota berubah. Tes pemulihan kegagalan inisialisasi dan resume tetap lulus.

Ini membuktikan perilaku aplikasi dan jalur sinyal browser, bukan hasil dengar pada speaker fisik, pengujian Safari/iOS, atau uji kegunaan dengan peserta manusia. Koreksi statistik dan batas interpretasi dari tahap 2 tetap berlaku.

## Bukti dan reproduksi

- `e2e/experience.spec.ts`: alur navigasi, tahun bersama, interaksi sentuh, tabel, responsivitas, dan pengukuran audio.
- `docs/screenshots/desktop-stage3-chart.png` dan `mobile-stage3-chart.png`.
- `docs/screenshots/desktop-stage3-audio.png` dan `mobile-stage3-audio.png`.
- Log konfirmasi lokal: `../DRAFT/gerah-stage3-browser-final.log`.
- Pemindaian mekanis Impeccable: `../DRAFT/gerah-stage3-design-scan.json`; tidak menghasilkan temuan.

Jalankan `npm test`, `npm run lint`, dan `npm run test:e2e`. Konfigurasi E2E membangun aplikasi sebelum pengujian. Untuk menggunakan Chrome yang sudah terpasang, isi `PW_CHROMIUM_PATH`. Pada mesin audit ini, `PW_ALLOW_ANTIVIRUS_INJECTION=1` hanya mengizinkan anotasi request Kaspersky yang sudah dibatasi pada pengujian sebelumnya; pengaturan antivirus tidak diubah.

Preview lokal tersedia pada port 4172. Pengujian ini tidak mengubah arsip mentah, perhitungan Python, ekspor data, atau deployment production.
