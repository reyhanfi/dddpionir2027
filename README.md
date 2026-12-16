# DDD Hub — PIONIR 2027

Web app *mobile-friendly* bergaya **Linktree beranak** untuk Divisi **DDD** (*Design, Dekor, Editing, Dokum*) PIONIR 2027 dengan integrasi tautan Google Drive (Docs/Sheets) dan fitur pencatatan + peminjaman alat dokumentasi wajib foto kamera langsung.

## Fitur Utama
- **Beranda Ringkas:** Info & Agenda Umum, 4 subdivisi (*Design, Dekor, Editing, Dokum*) dengan proteksi password per subdivisi, serta cabang **List Alat**.
- **Link Subdivisi:** Tambah tautan Google Docs, Sheets, Drive, Figma, Canva, dll., lengkap dengan pencarian dan dropdown filter jenis dokumen.
- **List Alat & Peminjaman (Kamera Aktif):**
  - Status alat jelas: **Di Sekre** dan **Dipinjam**.
  - Pencarian alat/pemilik + dropdown filter kategori dan status.
  - Form pinjam (*Nama Peminjam*, *Kapan Diambil*, *Kapan Dikembalikan*, **wajib foto live camera / galeri**).
  - Form pengembalian (**wajib foto live camera / galeri**) + **Riwayat Peminjaman** dengan perbandingan foto *side-by-side*.
  - Mendukung live camera (`getUserMedia`, tombol ganti kamera depan/belakang) serta fallback kamera bawaan HP dan galeri.

## Deploy (Vercel / Netlify)
Proyek ini siap langsung di-deploy tanpa konfigurasi tambahan:
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **HTTPS Otomatis:** Vercel & Netlify menyediakan HTTPS sehingga fitur **kamera langsung** otomatis aktif di HP maupun laptop (`vercel.json` sudah menyertakan header `Permissions-Policy: camera=(self)`).

## Konfigurasi Password Subdivisi
Atur environment variables berikut di dashboard Vercel/Netlify (atau ubah default-nya di `src/store/useAppStore.ts`):
```env
VITE_PASS_DESIGN=design27
VITE_PASS_DEKOR=dekor27
VITE_PASS_EDITING=editing27
VITE_PASS_DOKUM=dokum27
```

## Menjalankan Lokal
```bash
npm install
npm run dev
```
