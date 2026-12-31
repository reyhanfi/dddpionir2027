-- Jalankan TERAKHIR setelah semua migrasi sebelumnya (termasuk login-required.sql).
-- Mengizinkan maksimal 3 foto absen per akun per hari (WIB). Aman dijalankan ulang.
begin;

alter table public.attendance_entries add column if not exists id uuid;
update public.attendance_entries set id = gen_random_uuid() where id is null;
alter table public.attendance_entries alter column id set default gen_random_uuid();
alter table public.attendance_entries alter column id set not null;

do $$
declare
  pk_name text;
begin
  select conname into pk_name from pg_constraint
  where conrelid = 'public.attendance_entries'::regclass and contype = 'p';
  if pk_name is not null and pk_name <> 'attendance_entries_id_pkey' then
    execute format('alter table public.attendance_entries drop constraint %I', pk_name);
  end if;
end $$;
do $$
begin
  if not exists (
    select 1 from pg_constraint where conrelid = 'public.attendance_entries'::regclass and contype = 'p'
  ) then
    alter table public.attendance_entries add constraint attendance_entries_id_pkey primary key (id);
  end if;
end $$;

alter table public.attendance_entries add column if not exists slot smallint not null default 1;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'attendance_entries_slot_check' and conrelid = 'public.attendance_entries'::regclass) then
    alter table public.attendance_entries add constraint attendance_entries_slot_check check (slot between 1 and 3);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'attendance_entries_player_day_slot_key' and conrelid = 'public.attendance_entries'::regclass) then
    alter table public.attendance_entries add constraint attendance_entries_player_day_slot_key unique (player_id, day, slot);
  end if;
end $$;

-- Unggahan Storage: izinkan slot 1 (tanpa suffix), 2, dan 3 untuk hari ini.
drop policy if exists "Upload attendance photos" on storage.objects;
create policy "Upload attendance photos" on storage.objects for insert to authenticated with check (
  bucket_id = 'attendance-photos' and public.is_ddd_member()
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and split_part(name, '/', 2) ~ ('^' || to_char(now() at time zone 'Asia/Jakarta', 'YYYY-MM-DD') || '(-[23])?[.]webp$')
);

create or replace function public.submit_attendance(
  p_player_id uuid, p_name text, p_subdivision text, p_day date, p_photo_path text
)
returns void language plpgsql security definer set search_path = public
as $$
declare
  today date := (now() at time zone 'Asia/Jakarta')::date;
  target_slot smallint;
  used_slots int;
  slot_exists boolean;
begin
  if p_player_id is null or p_name is null or char_length(trim(p_name)) not between 1 and 40 then
    raise exception 'Nama peserta tidak valid';
  end if;
  if p_day is distinct from today then raise exception 'Absen hanya untuk hari ini (WIB)'; end if;
  if p_subdivision is null or p_subdivision not in ('DESIGN', 'DEKOR', 'EDITING', 'DOKUM', 'INTERNAL') then
    raise exception 'Subdivisi tidak valid';
  end if;
  if p_photo_path !~ ('^' || p_player_id::text || '/' || to_char(today, 'YYYY-MM-DD') || '(-[23])?[.]webp$') then
    raise exception 'Lokasi foto tidak valid';
  end if;
  target_slot := coalesce(nullif(substring(p_photo_path from '-([23])[.]webp$'), ''), '1')::smallint;
  if not exists (
    select 1 from storage.objects where bucket_id = 'attendance-photos' and name = p_photo_path
      and metadata->>'mimetype' = 'image/webp'
      and (metadata->>'size')::bigint between 1 and 2097152
  ) then raise exception 'Unggah foto wajah terlebih dahulu'; end if;
  perform pg_advisory_xact_lock(hashtext(p_player_id::text || today::text));
  select exists (
    select 1 from public.attendance_entries where player_id = p_player_id and day = today and slot = target_slot
  ) into slot_exists;
  if slot_exists then return; end if;
  select count(*) into used_slots from public.attendance_entries where player_id = p_player_id and day = today;
  if used_slots >= 3 then raise exception 'Batas 3 foto absen per hari sudah tercapai'; end if;
  insert into public.attendance_profiles (id, name) values (p_player_id, trim(p_name))
    on conflict (id) do update set name = excluded.name;
  insert into public.attendance_entries (player_id, day, slot, name, subdivision, photo_path)
    values (p_player_id, today, target_slot, trim(p_name), p_subdivision, p_photo_path);
end;
$$;
revoke all on function public.submit_attendance(uuid, text, text, date, text) from public, anon;
grant execute on function public.submit_attendance(uuid, text, text, date, text) to authenticated;

create or replace function public.submit_drive_attendance(
  p_player_id uuid, p_name text, p_subdivision text, p_day date, p_drive_id text
)
returns text language plpgsql security definer set search_path = public
as $$
declare
  profile public.member_profiles;
  next_slot smallint;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Server access required'; end if;
  if p_day is distinct from (now() at time zone 'Asia/Jakarta')::date then raise exception 'Absen hanya untuk hari ini (WIB)'; end if;
  if p_drive_id is null or p_drive_id !~ '^[A-Za-z0-9_-]{10,200}$' then raise exception 'ID foto Drive tidak valid'; end if;
  select * into profile from public.member_profiles where id = p_player_id;
  if not found then raise exception 'Profil akun tidak ditemukan'; end if;
  perform pg_advisory_xact_lock(hashtext(p_player_id::text || p_day::text));
  select coalesce(max(slot), 0) + 1 into next_slot
    from public.attendance_entries where player_id = p_player_id and day = p_day;
  if next_slot > 3 then raise exception 'Batas 3 foto absen per hari sudah tercapai'; end if;
  insert into public.attendance_profiles (id, name) values (profile.id, profile.name)
    on conflict (id) do update set name = excluded.name;
  insert into public.attendance_entries (player_id, day, slot, name, subdivision, photo_path, photo_drive_id)
    values (profile.id, p_day, next_slot, profile.name, profile.subdivision, null, p_drive_id);
  return p_drive_id;
end;
$$;
revoke all on function public.submit_drive_attendance(uuid, text, text, date, text) from public, anon, authenticated;
grant execute on function public.submit_drive_attendance(uuid, text, text, date, text) to service_role;

commit;
