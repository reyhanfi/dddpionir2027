-- UMUM tetap menyimpan Info & Agenda lama. ALL_DDD adalah kategori baru.
alter table public.hub_links drop constraint if exists hub_links_section_check;
alter table public.hub_links add constraint hub_links_section_check check (section in ('JUNDAN', 'UMUM', 'ALL_DDD', 'DESIGN', 'DEKOR', 'EDITING', 'DOKUM', 'INTERNAL'));
-- Jalankan setelah accounts.sql. Role admin hanya diberikan lewat SQL Editor/server.
alter table public.member_profiles add column if not exists is_organizer boolean not null default false;
revoke all on public.member_profiles from authenticated;
grant select on public.member_profiles to authenticated;
grant insert(id, name, subdivision), update(id, name, subdivision) on public.member_profiles to authenticated;
grant all on public.member_profiles to service_role;

-- Subdivisi ditentukan saat daftar. Perubahannya dikelola admin lewat SQL Editor.
create or replace function public.protect_member_subdivision()
returns trigger language plpgsql set search_path = public
as $$ begin
  if auth.role() = 'authenticated' and old.subdivision is distinct from new.subdivision then
    raise exception 'Hubungi admin untuk mengubah subdivisi';
  end if;
  return new;
end $$;
drop trigger if exists member_subdivision_guard on public.member_profiles;
create trigger member_subdivision_guard before update on public.member_profiles for each row execute function public.protect_member_subdivision();

create or replace function public.can_access_ddd_section(p_section text)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.member_profiles where id = (select auth.uid())
      and (is_organizer or p_section in ('UMUM', 'ALL_DDD') or p_section = subdivision)
  );
$$;
create or replace function public.is_ddd_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.member_profiles where id = (select auth.uid()) and is_organizer); $$;
revoke all on function public.can_access_ddd_section(text), public.is_ddd_admin() from public, anon;
grant execute on function public.can_access_ddd_section(text), public.is_ddd_admin() to authenticated;

drop policy if exists "Public access hub_links" on public.hub_links;
drop policy if exists "Read own DDD sections" on public.hub_links;
drop policy if exists "Public info agenda" on public.hub_links;
drop policy if exists "Add own DDD sections" on public.hub_links;
drop policy if exists "Admin update links" on public.hub_links;
drop policy if exists "Admin delete links" on public.hub_links;
create policy "Read own DDD sections" on public.hub_links for select to authenticated using (public.can_access_ddd_section(section));
create policy "Public info agenda" on public.hub_links for select to anon using (section = 'UMUM');
create policy "Add own DDD sections" on public.hub_links for insert to authenticated with check (public.can_access_ddd_section(section));
create policy "Admin update links" on public.hub_links for update to authenticated using (public.is_ddd_admin()) with check (public.is_ddd_admin());
create policy "Admin delete links" on public.hub_links for delete to authenticated using (public.is_ddd_admin());

-- Contoh: ganti alamat email lalu jalankan manual untuk menetapkan admin.
-- update public.member_profiles set is_organizer = true
-- where id = (select id from auth.users where email = 'admin@example.com');

-- Internal hanya ditempatkan admin, bukan melalui pendaftaran mandiri.
drop policy if exists "Internal assigned by admin" on public.member_profiles;
create policy "Internal assigned by admin" on public.member_profiles as restrictive
  for insert to authenticated with check (subdivision <> 'INTERNAL' or public.is_ddd_admin());
