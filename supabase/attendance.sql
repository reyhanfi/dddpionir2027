-- Jalankan setelah schema.sql; aman dijalankan ulang.
-- Absen mode tamu: identitas perangkat, tidak memakai pengenalan wajah.
create table if not exists public.attendance_profiles (
  id uuid primary key,
  name text not null check (char_length(trim(name)) between 1 and 40)
);
create table if not exists public.attendance_entries (
  player_id uuid not null references public.attendance_profiles(id),
  day date not null,
  name text not null check (char_length(trim(name)) between 1 and 40),
  subdivision text not null check (subdivision in ('DESIGN', 'DEKOR', 'EDITING', 'DOKUM', 'INTERNAL')),
  photo_path text not null,
  created_at timestamptz not null default now(),
  primary key (player_id, day)
);
alter table public.attendance_profiles enable row level security;
alter table public.attendance_entries enable row level security;
drop policy if exists "Read attendance profiles" on public.attendance_profiles;
create policy "Read attendance profiles" on public.attendance_profiles for select using (true);
drop policy if exists "Read attendance entries" on public.attendance_entries;
create policy "Read attendance entries" on public.attendance_entries for select using (true);
grant select on public.attendance_profiles, public.attendance_entries to anon, authenticated;
revoke insert, update, delete on public.attendance_profiles, public.attendance_entries from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attendance-photos', 'attendance-photos', true, 2097152, array['image/jpeg', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/webp'];
drop policy if exists "Read attendance photos" on storage.objects;
create policy "Read attendance photos" on storage.objects for select using (bucket_id = 'attendance-photos');
drop policy if exists "Upload attendance photos" on storage.objects;
create policy "Upload attendance photos" on storage.objects for insert with check (
  bucket_id = 'attendance-photos'
  and name ~ '^[0-9a-f-]{36}/[0-9]{4}-[0-9]{2}-[0-9]{2}[.]webp$'
  and split_part(name, '/', 2) = to_char(now() at time zone 'Asia/Jakarta', 'YYYY-MM-DD') || '.webp'
);

create or replace function public.submit_attendance(
  p_player_id uuid, p_name text, p_subdivision text, p_day date, p_photo_path text
)
returns void language plpgsql security definer set search_path = public
as $$
declare
  today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if p_player_id is null or p_name is null or char_length(trim(p_name)) not between 1 and 40 then
    raise exception 'Nama peserta tidak valid';
  end if;
  if p_day is distinct from today then raise exception 'Absen hanya untuk hari ini (WIB)'; end if;
  if p_subdivision is null or p_subdivision not in ('DESIGN', 'DEKOR', 'EDITING', 'DOKUM', 'INTERNAL') then
    raise exception 'Subdivisi tidak valid';
  end if;
  if p_photo_path is distinct from (p_player_id::text || '/' || to_char(today, 'YYYY-MM-DD') || '.webp') then
    raise exception 'Lokasi foto tidak valid';
  end if;
  if not exists (
    select 1 from storage.objects where bucket_id = 'attendance-photos' and name = p_photo_path
      and metadata->>'mimetype' = 'image/webp'
      and (metadata->>'size')::bigint between 1 and 2097152
  ) then raise exception 'Unggah foto wajah terlebih dahulu'; end if;
  insert into public.attendance_profiles (id, name) values (p_player_id, trim(p_name))
    on conflict (id) do update set name = excluded.name;
  insert into public.attendance_entries (player_id, day, name, subdivision, photo_path)
    values (p_player_id, today, trim(p_name), p_subdivision, p_photo_path)
    on conflict (player_id, day) do nothing;
end;
$$;
revoke all on function public.submit_attendance(uuid, text, text, date, text) from public;
grant execute on function public.submit_attendance(uuid, text, text, date, text) to anon, authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'attendance_profiles') then
    alter publication supabase_realtime add table public.attendance_profiles;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'attendance_entries') then
    alter publication supabase_realtime add table public.attendance_entries;
  end if;
end $$;
