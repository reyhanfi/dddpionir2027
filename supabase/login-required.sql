-- Jalankan TERAKHIR setelah schema.sql, attendance.sql, accounts.sql,
-- access.sql, dan attendance-drive.sql. Tidak menghapus data atau akun.
begin;

create or replace function public.is_ddd_member()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.member_profiles where id = (select auth.uid())); $$;
revoke all on function public.is_ddd_member() from public, anon;
grant execute on function public.is_ddd_member() to authenticated;

revoke all on public.hub_links, public.equipment, public.equipment_loans,
  public.equipment_bookings, public.attendance_profiles, public.attendance_entries from public, anon;

-- Remove the old anonymous/public policies; account-scoped link policies remain.
drop policy if exists "Public info agenda" on public.hub_links;
drop policy if exists "Public access hub_links" on public.hub_links;
drop policy if exists "Public access equipment" on public.equipment;
drop policy if exists "Public access equipment_loans" on public.equipment_loans;
drop policy if exists "Public access equipment_bookings" on public.equipment_bookings;

alter table public.hub_links enable row level security;
alter table public.equipment enable row level security;
alter table public.equipment_loans enable row level security;
alter table public.equipment_bookings enable row level security;

drop policy if exists "Member access equipment" on public.equipment;
create policy "Member access equipment" on public.equipment for all to authenticated
  using (public.is_ddd_member()) with check (public.is_ddd_member());
drop policy if exists "Member access loans" on public.equipment_loans;
create policy "Member access loans" on public.equipment_loans for all to authenticated
  using (public.is_ddd_member()) with check (public.is_ddd_member());
drop policy if exists "Member access bookings" on public.equipment_bookings;
create policy "Member access bookings" on public.equipment_bookings for all to authenticated
  using (public.is_ddd_member()) with check (public.is_ddd_member());
grant select, insert, update, delete on public.hub_links, public.equipment, public.equipment_loans,
  public.equipment_bookings to authenticated;

drop policy if exists "Read attendance profiles" on public.attendance_profiles;
create policy "Read attendance profiles" on public.attendance_profiles for select to authenticated using (public.is_ddd_member());
drop policy if exists "Read attendance entries" on public.attendance_entries;
create policy "Read attendance entries" on public.attendance_entries for select to authenticated using (public.is_ddd_member());
grant select on public.attendance_profiles, public.attendance_entries to authenticated;
revoke execute on function public.submit_attendance(uuid, text, text, date, text) from public, anon;

-- Private buckets: existing public URLs stop granting unauthenticated access.
-- The updated frontend resolves both old URLs and new storage:// references.
update storage.buckets set public = false where id in ('equipment-photos', 'attendance-photos');
drop policy if exists "Public read equipment photos" on storage.objects;
drop policy if exists "Public upload equipment photos" on storage.objects;
drop policy if exists "Read attendance photos" on storage.objects;
drop policy if exists "Member read DDD photos" on storage.objects;
create policy "Member read DDD photos" on storage.objects for select to authenticated
  using (bucket_id in ('equipment-photos', 'attendance-photos') and public.is_ddd_member());
drop policy if exists "Member upload equipment photos" on storage.objects;
create policy "Member upload equipment photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'equipment-photos' and public.is_ddd_member());

-- Recheck the profile at upload time, in addition to the account's own folder.
drop policy if exists "Upload attendance photos" on storage.objects;
create policy "Upload attendance photos" on storage.objects for insert to authenticated with check (
  bucket_id = 'attendance-photos' and public.is_ddd_member()
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and split_part(name, '/', 2) = to_char(now() at time zone 'Asia/Jakarta', 'YYYY-MM-DD') || '.webp'
);
commit;
