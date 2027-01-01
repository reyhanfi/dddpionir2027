-- Jalankan setelah access.sql dan internal-subdivision.sql.
-- Internal dapat membaca semua subdivisi, tanpa menjadi admin.
begin;
create or replace function public.can_read_ddd_section(p_section text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.member_profiles m where m.id = (select auth.uid())
      and (m.is_organizer or p_section in ('UMUM', 'ALL_DDD') or p_section = m.subdivision
        or (m.subdivision = 'INTERNAL' and p_section in ('DESIGN', 'DEKOR', 'EDITING', 'DOKUM', 'INTERNAL')))
  );
$$;
revoke all on function public.can_read_ddd_section(text) from public, anon;
grant execute on function public.can_read_ddd_section(text) to authenticated;
drop policy if exists "Read own DDD sections" on public.hub_links;
create policy "Read own DDD sections" on public.hub_links for select to authenticated
  using (public.can_read_ddd_section(section));
-- Insert/update/delete policies stay unchanged. is_organizer is not modified.
commit;
