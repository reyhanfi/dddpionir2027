# Akun, akses subdivisi, dan foto absen di Drive

## Setup database dan login

Jalankan SQL sesuai urutan: `supabase/schema.sql` (untuk database baru), `supabase/attendance.sql`, `supabase/accounts.sql`, `supabase/access.sql`, lalu `supabase/attendance-drive.sql`, dan terakhir **`supabase/login-required.sql`**. Untuk instalasi lama, tidak perlu menjalankan ulang schema utama. Jalankan ulang attendance.sql agar bucket menerima WebP, kemudian jalankan migrasi lain sesuai urutan. Setelah mengubah schema utama di masa depan, jalankan kembali access.sql agar kebijakan akses akun tetap terpasang.

Di Supabase Authentication, aktifkan Email provider dan konfirmasi email. Isi Site URL dan daftar Redirect URLs dengan URL website pengembangan/produksi. Daftar akun lewat website dengan nama, email, kata sandi, dan subdivisi; konfirmasi email lalu masuk. Profil dibuat saat pendaftaran. Akun lama yang belum punya profil akan diminta melengkapinya.

Setelah masuk, absen hanya memerlukan foto. Nama, subdivisi, dan ID peserta berasal dari profil/session yang diperiksa server. Streak mengikuti ID akun di semua perangkat. Anggota mengakses All DDD (`ALL_DDD`) dan subdivisinya sendiri; Info & Agenda Umum (`UMUM`) tetap terpisah di menu Pantau dan dapat dibaca pengunjung. RLS menolak pembacaan kategori lain. Subdivisi tidak dapat diubah sendiri setelah tersimpan.

## Menetapkan admin

Setelah akun admin didaftarkan, jalankan di SQL Editor dengan alamat email yang benar:

```sql
update public.member_profiles set is_organizer = true
where id = (select id from auth.users where email = 'email-admin@example.com');
```

Admin bisa membuka seluruh subdivisi, All DDD, dan arsip internal. Role admin hanya diubah melalui database/server. Tidak ada kata sandi subdivisi lagi. Untuk memindahkan subdivisi anggota, admin mengubah `member_profiles.subdivision` melalui SQL Editor; foto lama tetap berada di subdivisi yang tercatat saat absen.

## Google Drive

1. Buat project Google Cloud, aktifkan Drive API, dan siapkan OAuth consent serta OAuth client. Gunakan scope `https://www.googleapis.com/auth/drive.file`.
2. Dapatkan refresh token dari akun pengelola dengan akses offline melalui alur OAuth resmi. Untuk setup manual, [OAuth Playground](https://developers.google.com/oauthplayground/) mendukung OAuth client sendiri; tambahkan redirect URI Playground pada client tersebut. Pilih scope drive.file, berikan izin, lalu tukarkan authorization code. Simpan client ID, client secret, dan refresh token **hanya** dalam environment server/.env.local, tidak di chat atau repository. Pastikan status OAuth app dan izin akun sesuai untuk pemakaian produksi.
3. Buat folder menggunakan OAuth app yang sama: `node --env-file=.env.local scripts/create-drive-folder.mjs`. Script menampilkan folder ID untuk disimpan sebagai `GOOGLE_DRIVE_FOLDER_ID`. Ini memastikan folder dikenali scope drive.file; folder manual yang belum diberi akses ke aplikasi belum tentu dapat digunakan.
4. Isi environment Vercel: `VITE_ATTENDANCE_STORAGE=drive`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, dan keempat nilai GOOGLE_DRIVE (`GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, `GOOGLE_DRIVE_REFRESH_TOKEN`, `GOOGLE_DRIVE_FOLDER_ID`). Secret server **tidak boleh** memakai awalan VITE_. `ATTENDANCE_ALLOWED_ORIGIN` opsional, isi URL website persis tanpa trailing slash jika diperlukan.
5. Deploy ke Vercel. Untuk menguji route API lokal gunakan `vercel dev`; `npm run dev` hanya menjalankan frontend Vite. Integrasi Drive sengaja memberi pesan gagal jika server/environment belum terpasang, tanpa mengklaim absen berhasil.

## API key Supabase terbaru

Gunakan Publishable key (`sb_publishable_...`) untuk `VITE_SUPABASE_PUBLISHABLE_KEY` di frontend dan Secret key (`sb_secret_...`) untuk `SUPABASE_SECRET_KEY` di server. Keduanya tersedia pada Settings → API Keys di dashboard Supabase. Jangan menaruh Secret key pada variabel berawalan VITE_. Nilai URL project sama untuk `VITE_SUPABASE_URL` dan `SUPABASE_URL`.

Untuk perpindahan bertahap, kode masih menerima `VITE_SUPABASE_ANON_KEY` dan `SUPABASE_SERVICE_ROLE_KEY`; nama variabel baru diprioritaskan jika keduanya ada. Secret key baru dikirim sebagai header apikey tanpa menjadikannya bearer JWT. Pemeriksaan sesi pengguna tetap memakai JWT milik pengguna. Tidak ada perubahan SQL yang dibutuhkan untuk mengganti API key.

Jangan nonaktifkan key legacy sebelum frontend dan server yang sudah terpasang berhasil diuji dengan key baru. Agen tidak membuka atau mengubah file env; nilai disalin sendiri oleh pengelola.

## Penyimpanan dan perilaku

- File dikonversi ke **WebP** di browser, sisi terpanjang maksimal 960 px, kualitas 72%. Ukuran sebenarnya bergantung pada isi foto; server membatasi 2 MB/foto.
- File disimpan di folder Drive khusus. Database hanya menyimpan metadata absen dan ID file; tidak menyimpan base64 gambar. Foto tidak memerlukan link Drive publik: katalog memuat gambar melalui API website, yang hanya melayani file absen terdaftar dalam folder yang ditentukan.
- Endpoint memeriksa sesi Supabase dan profil server, tanggal WIB, struktur WebP, dan duplikat per akun/hari. Foto yang gagal dicatat di database tidak dihitung sebagai streak. Unggahan baru dibersihkan jika commit gagal secara pasti; pada gangguan dengan hasil commit belum diketahui, file dipertahankan agar catatan yang mungkin berhasil tidak kehilangan foto.
- Foto lama di Supabase tetap dapat ditampilkan. Migrasi tidak memindahkan atau menghapus file lama. Google Drive mengurangi pemakaian Storage Supabase, sedangkan pemuatan katalog tetap menggunakan kuota API/bandwidth hosting dan Drive.
- `VITE_ATTENDANCE_STORAGE=supabase` tetap tersedia; unggahan absen baru tetap WebP. Tanpa Supabase, fitur dikunci sampai layanan akun siap; tidak ada mode tamu untuk memakai fitur.

## Validasi

Jalankan `npm test` dan `npm run build`. Pengujian server menggunakan mock Google/Supabase untuk memeriksa identitas sesi, metadata profil, duplikat, rollback, dan pembatasan file. Uji login/konfirmasi email dan unggah Drive sungguhan memerlukan project serta kredensial yang sudah dikonfigurasi.

Referensi: [Drive multipart upload](https://developers.google.com/workspace/drive/api/guides/manage-uploads), [Google OAuth offline access](https://developers.google.com/identity/protocols/oauth2/web-server#offline), [Drive files dan media](https://developers.google.com/workspace/drive/api/guides/search-files), [Vercel Node.js Functions](https://vercel.com/docs/functions/runtimes/node-js).

## Pembatasan login wajib

Jalankan `supabase/login-required.sql` terakhir pada project aktif, setelah migrasi sebelumnya. Migrasi tidak menghapus data atau foto. Akses anonim ke tabel fitur dicabut dan bucket foto menjadi privat. Frontend baru tetap mengenali referensi Storage lama, tetapi memuatnya lewat SDK berautentikasi. Foto Drive juga memerlukan token sesi di header untuk dibaca maupun diunggah; token tidak ditempelkan ke URL foto.

Pastikan Preview Environment di Vercel mempunyai konfigurasi akun/server yang diisi sendiri oleh pengelola. Preview frontend lokal tidak menjalankan API Drive. Jangan commit file env atau memasukkan secret ke variabel `VITE_*`.
