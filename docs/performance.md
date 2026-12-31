# Audit dan optimasi performa

Laporan pengguna menguji server development Vite di port 3000. JavaScript development masih menyertakan React development, Vite client, dan hot reload. Laporan desktop mencatat performance 71 dengan LCP 5,6 detik. Laporan HP mencatat performance 50, LCP 33,2 detik, TBT 650 ms, dan unduhan sekitar 6 MB. Kedua laporan tersebut mencatat CLS 0; screenshot Live Metrics terpisah mencatat CLS sekitar 0,15.

## Perubahan

- Foto asli di `src/assets/hero` dan logo asli tetap disimpan. Turunan WebP 480/960/1440 px tersedia di `public/media/hero`; browser memilih ukuran sesuai layar. Tambahkan foto asli seperti biasa, lalu jalankan `python scripts/optimize-site-images.py` untuk membuat turunannya. Foto baru yang belum dioptimasi tetap dapat tampil melalui fallback asli.
- Gambar hero pertama ditemukan lewat preload HTML dan mendapat prioritas tinggi. Carousel tidak meminta semua foto ketika halaman pertama dibuka; gambar lain dimuat saat pengguna mengarah ke slide tersebut.
- Logo sidebar dan favicon memakai berkas kecil. Favicon sebelumnya memuat PNG besar di dalam SVG.
- Hero langsung tampil tanpa menunggu akun/database. Menu privat tetap mengikuti profil dan aturan akses yang sama.
- Halaman alat, booking, riwayat, dan subdivisi dipisahkan menjadi chunk. React dan Supabase dipisah agar dapat di-cache sendiri. Navigasi tetap memiliki skeleton dan animasi.
- Tampilan pertama tidak ditahan animasi masuk halaman. Animasi tetap berjalan saat pengguna berpindah halaman.
- Ruang tombol header, judul, dan loader streak disediakan agar tidak bergeser saat akun/progres dimuat.
- Landmark `main`, label aksesibel foto, kontras judul sidebar, dan `robots.txt` diperbaiki.
- PWA tetap mengecualikan API, autentikasi, dan foto absen dari cache service worker. Turunan foto hero adalah aset publik.

## Pengukuran yang dapat dibandingkan

Audit pembanding dijalankan pada build production lokal yang sama, akun pengunjung, Chrome headless tanpa ekstensi, dan Lighthouse 13.9.1. Audit HP memakai simulasi perangkat/jaringan/CPU bawaan Lighthouse. Nilai development milik pengguna bukan pembanding langsung untuk audit production ini.

| Metrik HP | Production sebelum optimasi | Production sesudah optimasi |
| --- | ---: | ---: |
| Performance | 74 | 96 |
| LCP | 8,0 detik | 2,5 detik |
| Total Blocking Time | 20 ms | 30 ms |
| CLS | 0 | 0 |
| Unduhan | 1.791 KiB | 297 KiB |
| Accessibility | 98 | 100 |
| Best Practices | 100 | 100 |
| SEO | 92 | 100 |

Audit desktop final: Performance 100, Accessibility 100, Best Practices 100, SEO 100; LCP 0,5 detik, TBT 0 ms, CLS 0,005, dan unduhan 297 KiB. Audit ini memakai preset desktop Lighthouse pada build production yang sama.

Nilai ini adalah pengukuran laboratorium lokal. Data akun yang berbeda, kecepatan Supabase/Drive, jaringan pengguna, dan hosting dapat menghasilkan angka berbeda. API Drive tidak diuji melalui `vite preview`, karena preview hanya melayani frontend. Log 404 pada laporan pengguna berasal dari foto absen yang sudah tidak tersedia di Drive; aplikasi tetap menampilkan placeholder tanpa menghapus catatan streak.

## Menguji ulang

Jalankan `npm run perf:preview`, lalu buka **http://127.0.0.1:4174/**. Perintah ini selalu membuat build baru sebelum membuka server preview, dan berhenti jika port 4174 sudah dipakai agar alamat audit tidak diam-diam pindah. Server development/API pada port 3000 tetap berjalan terpisah.

Jalankan Lighthouse pada alamat port 4174 tersebut. Jangan menggunakan `npm run dev` atau port 3000 untuk membandingkan hasil production. Gunakan mode HP/desktop dan kondisi throttling yang sama, dengan ekstensi dimatikan dan penyimpanan situs dibersihkan untuk pengujian cold load. Mode Incognito hanya cukup bila tidak ada ekstensi yang diizinkan berjalan dalam Incognito.

Preview ini untuk audit frontend. Untuk mengukur akun yang sudah login dan API Drive secara lengkap, gunakan deployment Vercel dengan build production dan bandingkan kondisi akun yang sama; server preview Vite tidak menjalankan fungsi API Vercel.

## Laporan lanjutan pengguna, 14:46

Kedua laporan 14:46 masih berisi `/@vite/client`, `/@react-refresh`, dan `/node_modules/.vite/deps/`: keduanya adalah server development. Skrip ekstensi browser juga ikut tercatat (`bubble_compiled.js` dan `pages/content-script-*.js`). Angka berikut tidak dibandingkan langsung dengan audit production tanpa ekstensi di atas:

| Metrik | HP | Desktop |
| --- | ---: | ---: |
| Performance | 42 | 71 |
| LCP | 23,4 detik | 4,5 detik |
| TBT | 1.220 ms | 20 ms |
| CLS | 0 | 0,011 |
| Unduhan | 3.986 KiB | 3.986 KiB |

Di HP, LCP membaik dari 33,2 menjadi 23,4 detik dan unduhan turun dari sekitar 6 MB menjadi 4 MB, tetapi TBT naik dari 650 menjadi 1.220 ms sehingga skor total turun. Laporan membuktikan adanya beban development dan ekstensi; laporan ini sendiri tidak cukup untuk menyimpulkan penyebab pasti kenaikan TBT tanpa trace pembanding dengan kondisi yang sama.

Rujukan: [Chrome DevTools Performance](https://developer.chrome.com/docs/devtools/performance/reference), [pengaruh kondisi browser pada Lighthouse](https://developer.chrome.com/docs/devtools/lighthouse), [preview build Vite](https://v6.vite.dev/guide/static-deploy.html), [optimasi CLS](https://web.dev/articles/optimize-cls).
