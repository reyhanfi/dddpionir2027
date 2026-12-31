# Memasang DDD Hub

Deploy website melalui HTTPS. Di Android buka lewat Chrome, lalu pilih tombol ikon ponsel di header atau menu **Instal aplikasi**. Di iPhone buka lewat Safari, pilih **Bagikan → Tambahkan ke Layar Utama**.

PWA memakai ikon DDD dan membuka website dalam jendela aplikasi. Login, absen, katalog foto, dan sinkronisasi tetap membutuhkan internet. Saat offline, aplikasi menampilkan halaman pemberitahuan koneksi.

Service worker hanya menyimpan aset UI publik. Foto absen, API, data akun, dan request ke Supabase tidak disimpan dalam cache PWA. Versi baru ditawarkan lewat tombol **Perbarui** agar halaman tidak memuat ulang saat pengguna sedang mengisi data.

Untuk menguji build lokal: jalankan `npm run build`, lalu `npm run preview`. Service worker aktif pada build production di HTTPS atau localhost; mode `npm run dev` tidak mendaftarkan service worker agar perubahan kode langsung terlihat. Tidak ada konfigurasi environment baru untuk PWA.
