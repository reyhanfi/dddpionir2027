-- ============================================================
-- DDD Hub PIONIR 2027 — Supabase Database & Storage Setup
-- Copy-paste seluruh isi file ini ke SQL Editor di Supabase lalu klik RUN
-- ============================================================

-- 1. Tabel Link Subdivisi, Info Umum & Jundan (Organizer)
create table if not exists public.hub_links (
  id text primary key,
  section text not null check (section in ('JUNDAN', 'UMUM', 'ALL_DDD', 'DESIGN', 'DEKOR', 'EDITING', 'DOKUM', 'INTERNAL')),
  title text not null,
  url text not null,
  kind text not null default 'OTHER',
  created_at timestamptz not null default now()
);

alter table public.hub_links
  drop constraint if exists hub_links_section_check;
alter table public.hub_links
  add constraint hub_links_section_check
  check (section in ('JUNDAN', 'UMUM', 'ALL_DDD', 'DESIGN', 'DEKOR', 'EDITING', 'DOKUM', 'INTERNAL'));

-- 2. Tabel Daftar Alat Dokum
create table if not exists public.equipment (
  id text primary key,
  name text not null,
  category text not null default 'OTHER',
  owner_name text not null,
  owner_contact text,
  accessories_list text,
  created_at timestamptz not null default now()
);

-- 3. Tabel Riwayat Peminjaman Alat (dengan URL foto publik)
create table if not exists public.equipment_loans (
  id text primary key,
  equipment_id text not null references public.equipment(id) on delete cascade,
  borrower_name text not null,
  status text not null check (status in ('BORROWED', 'RETURNED', 'ISSUE_REPORTED')),
  picked_up_at text not null,
  due_return_at text not null,
  returned_at timestamptz,
  pickup_condition_note text,
  pickup_photo_url text not null,
  return_condition_note text,
  return_photo_url text,
  created_at timestamptz not null default now()
);

-- 3b. Tabel Booking / Jadwal Pemakaian Alat
create table if not exists public.equipment_bookings (
  id text primary key,
  equipment_id text not null references public.equipment(id) on delete cascade,
  booker_name text not null,
  purpose text not null,
  start_at text not null,
  end_at text not null,
  created_at timestamptz not null default now()
);

-- 4. Aktifkan RLS & Izinkan Akses Publik untuk Hub Panitia
alter table public.hub_links enable row level security;
alter table public.equipment enable row level security;
alter table public.equipment_loans enable row level security;
alter table public.equipment_bookings enable row level security;

drop policy if exists "Public access hub_links" on public.hub_links;
create policy "Public access hub_links" on public.hub_links
  for all using (true) with check (true);

drop policy if exists "Public access equipment" on public.equipment;
create policy "Public access equipment" on public.equipment
  for all using (true) with check (true);

drop policy if exists "Public access equipment_loans" on public.equipment_loans;
create policy "Public access equipment_loans" on public.equipment_loans
  for all using (true) with check (true);

drop policy if exists "Public access equipment_bookings" on public.equipment_bookings;
create policy "Public access equipment_bookings" on public.equipment_bookings
  for all using (true) with check (true);

-- 5. Buat Bucket Storage Publik untuk Foto Alat
insert into storage.buckets (id, name, public)
values ('equipment-photos', 'equipment-photos', true)
on conflict (id) do update set public = true;

-- 6. Izinkan semua orang melihat & mengunggah foto ke bucket equipment-photos
drop policy if exists "Public read equipment photos" on storage.objects;
create policy "Public read equipment photos" on storage.objects
  for select using (bucket_id = 'equipment-photos');

drop policy if exists "Public upload equipment photos" on storage.objects;
create policy "Public upload equipment photos" on storage.objects
  for insert with check (bucket_id = 'equipment-photos');

-- 7. Aktifkan Realtime agar perubahan otomatis tampil di semua device
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'hub_links'
  ) then
    alter publication supabase_realtime add table public.hub_links;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'equipment'
  ) then
    alter publication supabase_realtime add table public.equipment;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'equipment_loans'
  ) then
    alter publication supabase_realtime add table public.equipment_loans;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'equipment_bookings'
  ) then
    alter publication supabase_realtime add table public.equipment_bookings;
  end if;
end $$;
