# Gerah — tahap pertama

Selesai lokal pada 20 Oktober 2026. Belum dipush atau dideploy. Preview: http://127.0.0.1:4172/.

## Perubahan

- Nama kota dan angka personal selalu berasal dari pilihan yang sama; panel menampilkan loading saat series yang cocok belum tersedia.
- Request lama yang gagal diabaikan. Kegagalan kota memiliki tombol retry; pemuatan awal juga dapat dicoba ulang.
- Fetch memiliki batas waktu 15 detik dan kontrak runtime untuk series/metadata. Respons dengan slug keliru, tahun tidak lengkap, nilai non-finite, atau metadata invalid ditolak.
- Kegagalan AudioContext/resume memulihkan kontrol. Caption mengikuti clock audio; Stop, pergantian kota, unmount, dan tab tersembunyi menghentikan pemutar.
- Validator harian menolak tanggal duplikat/invalid dan menghitung non-finite sebagai missing.
- Narasi signifikansi, baseline, dan dugaan penyebab perubahan Palu diperjelas. Angka ekspor tidak berubah.
- Kontrak grain/unit/batas klaim tersedia di DATA-CONTRACT.md. README, URL demo, screenshot, ignore, lint scope, dan launcher pengujian diperbarui.

## Verifikasi

20 Vitest, 21 pytest, dan 20 Playwright tests lulus. TypeScript, production build dan lint tanpa error/warning. Playwright memeriksa viewport 375×812 dan 1440×900 dengan Chrome desktop; bukan perangkat fisik. Screenshot panel kota mobile dan audio desktop diperiksa. Pemeriksaan mekanis UI tidak menghasilkan temuan.

Tes browser pertama mendeteksi request skrip Kaspersky yang disisipkan lingkungan PC. Konfirmasi terakhir memakai opsi eksplisit PW_ALLOW_ANTIVIRUS_INJECTION=1 untuk mencatat host/path skrip tersebut terpisah; request eksternal lainnya tetap dianggap gagal. Tidak ada perubahan konfigurasi antivirus.

Bukti browser: ../DRAFT/Gerah-Audit-2026-10-20/stage1-browser-final.txt relatif terhadap parent folder repo. Screenshot di docs/screenshots. git diff --check bersih.

## Berikutnya

Tahap kedua: pulihkan snapshot raw dan provenance, validasi ulang bootstrap pada batas tahun, lalu evaluasi autokorelasi, multiple testing, dan sensitivitas perubahan pola. Klaim kelengkapan raw harian belum direproduksi. Angka 18 kota signifikan masih hasil uji awal yang belum dikoreksi; hasil sensitivitas audit bukan pengganti hasil final.
