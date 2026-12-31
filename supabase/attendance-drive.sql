-- Jalankan setelah attendance.sql DAN accounts.sql.
-- Database hanya menyimpan metadata dan ID Drive, tidak ada gambar/base64.
alter table public.attendance_entries alter column photo_path drop not null;
alter table public.attendance_entries add column if not exists photo_drive_id text;
-- Secret keys tetap memerlukan grant tabel, walaupun melewati RLS.
grant usage on schema public to service_role;
grant select on public.member_profiles, public.attendance_profiles, public.attendance_entries to service_role;
create unique index if not exists attendance_unique_drive_photo on public.attendance_entries(photo_drive_id) where photo_drive_id is not null;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'attendance_one_photo_source' and conrelid = 'public.attendance_entries'::regclass) then
    alter table public.attendance_entries add constraint attendance_one_photo_source
      check (num_nonnulls(photo_path, photo_drive_id) = 1);
  end if;
end $$;

create or replace function public.submit_drive_attendance(
  p_player_id uuid, p_name text, p_subdivision text, p_day date, p_drive_id text
)
returns text language plpgsql security definer set search_path = public
as $$
declare
  profile public.member_profiles;
  saved_id text;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Server access required'; end if;
  if p_day is distinct from (now() at time zone 'Asia/Jakarta')::date then raise exception 'Absen hanya untuk hari ini (WIB)'; end if;
  if p_drive_id is null or p_drive_id !~ '^[A-Za-z0-9_-]{10,200}$' then raise exception 'ID foto Drive tidak valid'; end if;
  select * into profile from public.member_profiles where id = p_player_id;
  if not found then raise exception 'Profil akun tidak ditemukan'; end if;
  insert into public.attendance_profiles (id, name) values (profile.id, profile.name)
    on conflict (id) do update set name = excluded.name;
  insert into public.attendance_entries (player_id, day, name, subdivision, photo_path, photo_drive_id)
    values (profile.id, p_day, profile.name, profile.subdivision, null, p_drive_id)
    on conflict (player_id, day) do nothing;
  select photo_drive_id into saved_id from public.attendance_entries where player_id = p_player_id and day = p_day;
  return saved_id;
end;
$$;
revoke all on function public.submit_drive_attendance(uuid, text, text, date, text) from public, anon, authenticated;
grant execute on function public.submit_drive_attendance(uuid, text, text, date, text) to service_role;
