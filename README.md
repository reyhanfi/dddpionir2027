# DDD Hub — PIONIR 2027

Web app *mobile-friendly* bergaya **Linktree beranak** untuk Divisi **DDD** (*Design, Dekor, Editing, Dokum*) PIONIR 2027 dengan integrasi **Supabase** (database + penyimpanan foto privat) dan kamera langsung.

## Dashboard, akun, dan absen foto

- Tampilan merah, font DM Sans (lokal, berlisensi SIL OFL), logo DDD, sidebar desktop tetap di tempat, dan layout responsif HP. Semua foto `src/assets/hero` dipertahankan dalam carousel dengan panah kiri/kanan.
- Foto hero di kiri, jumlah streak, kalender harian dan tombol **Nyalakan streak** di kanan. Pada layar kecil, keduanya tersusun vertikal.
- **Masuk / Daftar** tersedia di header atas. Daftar dengan email, kata sandi, nama dan subdivisi. Setelah konfirmasi email dan login, absen cukup mengambil/mengunggah foto; nama dan subdivisi otomatis dari profil. Streak mengikuti akun lintas perangkat.
- Menu **Pantau** tetap berisi **Beranda** dan **Info & Agenda Umum** (`UMUM`, isi lama tetap). Kelompok **Subdivisi** hanya berisi subdivisi anggota (seluruh subdivisi untuk admin). Bagian bersama memakai **Info & Agenda Umum**; menu All DDD sudah digabung ke sana. Isi masing-masing subdivisi dan tampilan daftar tautannya tetap dipertahankan.
- Anggota membuka subdivisinya sendiri tanpa sandi subdivisi; admin membuka seluruh subdivisi dan arsip internal. Seluruh fitur, termasuk Info & Agenda Umum, memerlukan login dan profil lengkap. Akses dibatasi juga melalui RLS database, dan subdivisi anggota hanya bisa dipindahkan admin.
- Foto absen dikonversi ke **WebP**, sisi terpanjang maksimal 960 px, kualitas 72%. Satu absen per akun per hari (WIB); terlewat sehari mereset streak, rekor pribadi tetap tersimpan.
- Katalog foto per tanggal dan subdivisi, filter foto sendiri, serta pembesaran foto. Foto katalog hanya dapat dilihat anggota yang sudah login. Foto Drive diperiksa ulang saat katalog dimuat ulang dan tidak disimpan dalam cache browser/CDN; file yang sudah di-Trash menampilkan placeholder tanpa menghapus catatan streak.
- Event **Senin–Minggu WIB**: streak beruntun terpanjang dalam minggu tersebut dan pemilik yang barangnya paling sering dipinjam berdasarkan tanggal pengambilan alat. Booking belum dihitung. Skor seri berbagi peringkat.
- Google Drive opsional untuk file foto. Database cukup menyimpan metadata dan ID file; Supabase Storage tetap tersedia. Foto lama tidak dipindahkan/dihapus. Tanpa konfigurasi Supabase, fitur tetap terkunci; tidak ada bypass akun atau sandi organizer lokal.

**Setup lengkap:** baca [docs/drive-attendance.md](docs/drive-attendance.md). Urutan migrasi: schema.sql (database baru), attendance.sql, accounts.sql, access.sql, attendance-drive.sql untuk Drive, dan terakhir **login-required.sql** untuk menutup akses anonim serta membuat bucket foto privat. Role admin ditetapkan lewat SQL Editor; tidak ada tombol untuk mengangkat diri menjadi admin.

`npm run dev` menjalankan frontend. Route Google Drive memerlukan deployment Vercel atau `vercel dev`, serta nama environment server yang didokumentasikan pada panduan setup. Login email dan koneksi Drive sungguhan perlu diuji setelah konfigurasi akun/backend. Kamera membutuhkan HTTPS atau localhost.

Jika pernah menambah tautan pada kategori ALL_DDD, jalankan `supabase/merge-shared-links.sql` untuk memindahkan kategorinya ke UMUM di database; aplikasi juga menampilkan tautan lama yang masih berhak diakses pada Info & Agenda Umum.

Validasi: `npm test` dan `npm run build`.

## Setup Supabase (Gratis, ~3 Menit)
1. Buat project gratis di [supabase.com](https://supabase.com).
2. Buka **SQL Editor**, jalankan migrasi sesuai urutan di atas. Untuk project yang sudah ada, jalankan `supabase/login-required.sql` terakhir setelah migrasi akun/Drive sebelumnya. Jangan menjalankan hanya schema.sql karena pembatasan akun memerlukan migrasi lainnya.
3. Buka **Project Settings → API** lalu salin:
   - `Project URL` → `VITE_SUPABASE_URL`
   - `anon public` key → `VITE_SUPABASE_ANON_KEY`

## Deploy di Vercel
1. Import repository `reyhanfi/dddpionir2027` di [vercel.com](https://vercel.com).
2. Masukkan **Environment Variables**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - Untuk Drive, tambahkan nama environment server yang didokumentasikan pada panduan setup (lihat panduan setup).
3. Klik **Deploy** — HTTPS dan izin kamera (`vercel.json`) aktif otomatis!

## Login wajib, kalender, dan konfirmasi

Seluruh fitur memerlukan sesi Supabase dan profil akun yang cocok. Pengunjung hanya melihat halaman masuk dan foto hero publik. Foto absen/alat diambil melalui akses berautentikasi; nama/ID file tidak menjadi pengganti login. Setelah logout, fitur ditutup dan respons lama tidak boleh mengisi kembali data akun.

**Penting untuk instalasi yang sudah berjalan:** jalankan `supabase/login-required.sql` di SQL Editor. Perubahan kode saja tidak mengubah policy database project aktif. Migrasi ini mempertahankan data dan foto lama, menghapus izin anonim yang lama, serta membuat bucket foto privat. Jangan menjalankan ulang migrasi lama sesudahnya tanpa menjalankan `login-required.sql` kembali.

Status alat mempertimbangkan peminjaman dan booking: **Dibooking** selama jadwal aktif, **Di Sekre** sebelum jadwal dimulai disertai informasi booking berikutnya, dan **Dipinjam** setelah diambil. Booking selesai tidak menahan alat. Pemilihan tanggal memakai kalender DDD; pembatalan memakai konfirmasi di dalam web.
