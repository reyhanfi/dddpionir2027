# Instruksi agen untuk repository ini

## Jangan membuka env atau mengungkap rahasia

Instruksi eksplisit pengguna: **jangan membuka file env**. Aturan ini berlaku untuk seluruh repository dan seluruh agen yang mengerjakannya.

- Jangan membaca, membuka, menyalin, mencari isi, atau menampilkan file `.env`, `.env.*`, `*.env`, maupun file konfigurasi lain yang memuat nilai environment/rahasia. Ini termasuk `.env.local`, `.env.production`, backup, dan salinannya. Jangan membuka `.env.example` juga; aturan pengguna mencakup file env.
- Jangan mengakses file tersebut melalui terminal, editor, browser, tools, skrip, subagen, atau cara tidak langsung. Jangan memindahkannya ke file sementara untuk dibaca.
- Jangan menampilkan atau menginventarisasi nilai environment proses. Hindari perintah seperti `env`, `printenv`, `set`, `Get-ChildItem Env:`, pembacaan `process.env` untuk inspeksi, atau dump konfigurasi/debug yang dapat membocorkan nilainya.
- Batasi pencarian isi repository secara eksplisit agar semua file env dan direktori rahasia dikecualikan. Jangan memasukkan file env ke diff, laporan, screenshot, commit, atau output tool.
- Aplikasi dan perintah build/test normal boleh memuat env secara otomatis untuk berjalan, selama agen tidak membaca isinya, mengekstrak nilainya, atau mencetak nilai tersebut. Jangan mengaktifkan logging/debug yang mencetak konfigurasi rahasia.
- Kerjakan kode berdasarkan nama variabel yang digunakan di source code dan dokumentasi. Untuk konfigurasi baru, dokumentasikan nama variabel serta placeholder di Markdown; biarkan pengguna mengisi nilainya sendiri.
- Jangan meminta pengguna mengirim nilai secret di chat. Pengguna dapat memasangnya sendiri di file lokal atau pengaturan environment hosting.
- Jika suatu langkah memerlukan pemeriksaan nilai rahasia, berhenti pada langkah tersebut dan minta pengguna melakukan pemeriksaan sendiri tanpa mengirim nilainya. Lanjutkan pekerjaan lain yang tidak membutuhkan akses tersebut.
- Pengecualian hanya berlaku jika pengguna secara eksplisit mengubah instruksi larangan ini. Permintaan umum untuk memperbaiki, menjalankan, atau men-deploy aplikasi bukan izin membuka env.
