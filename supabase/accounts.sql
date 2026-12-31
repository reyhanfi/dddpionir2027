-- Jalankan SETELAH attendance.sql. Aktifkan Email provider di Supabase Auth.
create table if not exists public.member_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40),
  subdivision text not null check (subdivision in ('DESIGN', 'DEKOR', 'EDITING', 'DOKUM', 'INTERNAL')),
  created_at timestamptz not null default now()
);
alter table public.member_profiles enable row level security;
grant select, insert, update on public.member_profiles to authenticated;
revoke all on public.member_profiles from anon;
drop policy if exists "Own member profile" on public.member_profiles;
create policy "Own member profile" on public.member_profiles for all to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create or replace function public.create_ddd_member_profile()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if char_length(trim(new.raw_user_meta_data->>'name')) between 1 and 40
    and new.raw_user_meta_data->>'subdivision' in ('DESIGN', 'DEKOR', 'EDITING', 'DOKUM') then
    insert into public.member_profiles (id, name, subdivision)
      values (new.id, trim(new.raw_user_meta_data->>'name'), new.raw_user_meta_data->>'subdivision')
      on conflict (id) do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists on_ddd_member_created on auth.users;
create trigger on_ddd_member_created after insert on auth.users for each row execute function public.create_ddd_member_profile();
revoke all on function public.create_ddd_member_profile() from public, anon, authenticated;

-- Every attendance write, including the old Storage RPC, must use the signed-in profile.
create or replace function public.enforce_attendance_account()
returns trigger language plpgsql security definer set search_path = public
as $$
declare profile public.member_profiles;
begin
  if auth.role() is distinct from 'service_role' and (auth.uid() is null or auth.uid() <> new.player_id) then
    raise exception 'Masuk dengan akun sendiri untuk absen';
  end if;
  select * into profile from public.member_profiles where id = new.player_id;
  if not found then raise exception 'Lengkapi profil akun terlebih dahulu'; end if;
  new.name := profile.name;
  new.subdivision := profile.subdivision;
  return new;
end;
$$;
drop trigger if exists attendance_requires_account on public.attendance_entries;
create trigger attendance_requires_account before insert on public.attendance_entries
  for each row execute function public.enforce_attendance_account();
revoke all on function public.enforce_attendance_account() from public, anon, authenticated;
revoke execute on function public.submit_attendance(uuid, text, text, date, text) from anon;
grant execute on function public.submit_attendance(uuid, text, text, date, text) to authenticated;

-- WebP uploads can only go into the signed-in user's own folder.
drop policy if exists "Upload attendance photos" on storage.objects;
create policy "Upload attendance photos" on storage.objects for insert to authenticated with check (
  bucket_id = 'attendance-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and split_part(name, '/', 2) = to_char(now() at time zone 'Asia/Jakarta', 'YYYY-MM-DD') || '.webp'
);
