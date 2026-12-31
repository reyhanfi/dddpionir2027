-- Jalankan setelah accounts.sql, access.sql, attendance-drive.sql,
-- login-required.sql, dan internal-subdivision.sql jika digunakan.
-- Sumber nama: public.member_profiles.name. Tidak mengubah email, role,
-- subdivisi, tanggal absen, streak, atau referensi foto.
begin;

-- Preserve historical data while enforcing member IDs on new attendance profiles.
do $$ begin
  if not exists (select 1 from pg_constraint
    where conrelid = 'public.attendance_profiles'::regclass
      and conname = 'attendance_profiles_member_profile_fkey') then
    alter table public.attendance_profiles
      add constraint attendance_profiles_member_profile_fkey foreign key (id)
      references public.member_profiles(id) on delete restrict not valid;
  end if;
  if not exists (select 1 from public.attendance_profiles a
    where not exists (select 1 from public.member_profiles m where m.id = a.id)) then
    alter table public.attendance_profiles validate constraint attendance_profiles_member_profile_fkey;
  else
    raise notice 'Ada absen lama tanpa member_profiles. Data dipertahankan; FK berlaku untuk data baru. Periksa sebelum VALIDATE CONSTRAINT.';
  end if;
end $$;

-- Only attendance IDs and names are exposed; member profile RLS remains intact.
create or replace function public.get_ddd_attendance_profiles()
returns table (id uuid, name text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.member_profiles m where m.id = (select auth.uid())) then
    raise exception 'Masuk dengan profil anggota untuk melihat absen' using errcode = '42501';
  end if;
  return query select a.id, coalesce(m.name, a.name)
    from public.attendance_profiles a
    left join public.member_profiles m on m.id = a.id;
end;
$$;
revoke all on function public.get_ddd_attendance_profiles() from public, anon;
grant execute on function public.get_ddd_attendance_profiles() to authenticated;

create or replace function public.sync_ddd_member_name()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update auth.users
    set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)
      || jsonb_build_object('name', new.name, 'full_name', new.name, 'display_name', new.name)
    where id = new.id
      and (raw_user_meta_data->>'name' is distinct from new.name
        or raw_user_meta_data->>'full_name' is distinct from new.name
        or raw_user_meta_data->>'display_name' is distinct from new.name);
  update public.attendance_profiles set name = new.name
    where id = new.id and name is distinct from new.name;
  update public.attendance_entries set name = new.name
    where player_id = new.id and name is distinct from new.name;
  return new;
end;
$$;
revoke all on function public.sync_ddd_member_name() from public, anon, authenticated;

drop trigger if exists ddd_member_name_sync on public.member_profiles;
create trigger ddd_member_name_sync after insert or update of name on public.member_profiles
  for each row execute function public.sync_ddd_member_name();

-- Backfill existing names without touching profile timestamps or creating attendance.
update auth.users as u
set raw_user_meta_data = coalesce(u.raw_user_meta_data, '{}'::jsonb)
  || jsonb_build_object('name', p.name, 'full_name', p.name, 'display_name', p.name)
from public.member_profiles as p where u.id = p.id
  and (u.raw_user_meta_data->>'name' is distinct from p.name
    or u.raw_user_meta_data->>'full_name' is distinct from p.name
    or u.raw_user_meta_data->>'display_name' is distinct from p.name);
update public.attendance_profiles as a set name = p.name
  from public.member_profiles as p where a.id = p.id and a.name is distinct from p.name;
update public.attendance_entries as a set name = p.name
  from public.member_profiles as p where a.player_id = p.id and a.name is distinct from p.name;

-- Members still read only their own profile under the existing RLS policy.
do $$ begin
  if not exists (select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'member_profiles') then
    alter publication supabase_realtime add table public.member_profiles;
  end if;
end $$;
commit;
