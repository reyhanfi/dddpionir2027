# DDD Hub

Web app *mobile-friendly* bergaya **Linktree beranak** untuk Divisi **DDD** (*Design, Dekor, Editing, Dokum*) dengan integrasi tautan Google Drive (Docs/Sheets) dan fitur pencatatan + peminjaman alat dokumentasi wajib foto.

## Fitur Utama
- **Beranda Ringkas:** Info & Agenda Umum, 4 subdivisi (*Design, Dekor, Editing, Dokum*) dalam tampilan *row* + proteksi password per subdivisi, serta cabang **List Alat**.
- **Link Subdivisi:** Tambah tautan Google Docs, Sheets, Drive, Figma, Canva, dll., lengkap dengan pencarian dan dropdown filter jenis dokumen.
- **List Alat & Peminjaman:**
  - Status alat jelas: **Di Sekre** dan **Dipinjam**.
  - Pencarian alat/pemilik + dropdown filter kategori dan status.
  - Form pinjam (*Nama Peminjam*, *Kapan Diambil*, *Kapan Dikembalikan*, **wajib foto pengambilan**).
  - Form pengembalian (**wajib foto pengembalian**) + **Riwayat Peminjaman** dengan perbandingan foto *side-by-side*.

## Menjalankan Secara Lokal
```bash
npm install
npm run dev
```

## Konfigurasi Password Subdivisi
Password internal masing-masing subdivisi dapat diubah langsung pada konstanta `SUBDIVISION_PASSWORDS` di `src/store/useAppStore.ts`.
