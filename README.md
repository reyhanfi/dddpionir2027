# DDD Hub — PIONIR 2027

Web app *mobile-friendly* bergaya **Linktree beranak** untuk Divisi **DDD** (*Design, Dekor, Editing, Dokum*) PIONIR 2027 dengan integrasi **Supabase** (database + penyimpanan foto publik) dan kamera langsung.

## Setup Supabase (Gratis, ~3 Menit)
1. Buat project gratis di [supabase.com](https://supabase.com).
2. Buka menu **SQL Editor** → **New Query** → copy-paste seluruh isi file `supabase/schema.sql` → klik **Run**.
3. Buka **Project Settings → API** lalu salin:
   - `Project URL` → `VITE_SUPABASE_URL`
   - `anon public` key → `VITE_SUPABASE_ANON_KEY`

## Deploy di Vercel
1. Import repository `reyhanfi/dddpionir2027` di [vercel.com](https://vercel.com).
2. Masukkan **Environment Variables**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - *(Opsional)* `VITE_PASS_DESIGN`, `VITE_PASS_DEKOR`, `VITE_PASS_EDITING`, `VITE_PASS_DOKUM`
3. Klik **Deploy** — HTTPS dan izin kamera (`vercel.json`) aktif otomatis!
