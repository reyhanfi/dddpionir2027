-- Jalankan setelah accounts.sql, internal-subdivision.sql, dan sync-member-names.sql.
-- Katalog mengikuti subdivisi profil terbaru, termasuk untuk foto lama.
-- Tidak mengubah foto, tanggal absen, streak, nama, atau hak akses akun.
begin;

create or replace function public.sync_ddd_member_subdivision()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.attendance_entries as a
    set subdivision = new.subdivision
    where a.player_id = new.id
      and a.subdivision is distinct from new.subdivision;
  return new;
end;
$$;
revoke all on function public.sync_ddd_member_subdivision() from public, anon, authenticated;

drop trigger if exists ddd_member_subdivision_sync on public.member_profiles;
create trigger ddd_member_subdivision_sync
  after insert or update of subdivision on public.member_profiles
  for each row execute function public.sync_ddd_member_subdivision();

-- Perbarui foto yang sudah ada berdasarkan UID; nama yang sama tidak tercampur.
update public.attendance_entries as a
  set subdivision = p.subdivision
  from public.member_profiles as p
  where a.player_id = p.id
    and a.subdivision is distinct from p.subdivision;

commit;
