-- Jalankan TERAKHIR setelah login-required.sql. Aman dijalankan ulang.
-- Tidak mengubah akun/data lama atau memberi hak admin pada anggota Internal.
begin;
alter table public.member_profiles drop constraint if exists member_profiles_subdivision_check;
alter table public.member_profiles add constraint member_profiles_subdivision_check
  check (subdivision in ('DESIGN', 'DEKOR', 'EDITING', 'DOKUM', 'INTERNAL'));
alter table public.attendance_entries drop constraint if exists attendance_entries_subdivision_check;
alter table public.attendance_entries add constraint attendance_entries_subdivision_check
  check (subdivision in ('DESIGN', 'DEKOR', 'EDITING', 'DOKUM', 'INTERNAL'));
alter table public.hub_links drop constraint if exists hub_links_section_check;
alter table public.hub_links add constraint hub_links_section_check
  check (section in ('JUNDAN', 'UMUM', 'ALL_DDD', 'DESIGN', 'DEKOR', 'EDITING', 'DOKUM', 'INTERNAL'));

-- Akun baru tidak boleh menempatkan dirinya ke Internal melalui API profil.
-- Trigger pendaftaran accounts.sql juga hanya menerima empat subdivisi umum.
drop policy if exists "Internal assigned by admin" on public.member_profiles;
create policy "Internal assigned by admin" on public.member_profiles as restrictive
  for insert to authenticated with check (subdivision <> 'INTERNAL' or public.is_ddd_admin());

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

revoke all on function public.submit_attendance(uuid, text, text, date, text) from public, anon;
grant execute on function public.submit_attendance(uuid, text, text, date, text) to authenticated;
commit;

-- Setelah akun koordinator/subkoordinator terdaftar, admin dapat mengubah
-- member_profiles.subdivision menjadi INTERNAL melalui Table Editor.
-- Pertahankan id dan is_organizer; Internal tidak otomatis menjadi admin.
