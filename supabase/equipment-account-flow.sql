-- Jalankan setelah seluruh migrasi akun/akses. Tidak menebak UID dari nama lama.
-- Pasang SEBELUM frontend baru dideploy. Tidak menghapus booking/riwayat/foto.
begin;
alter table public.equipment_bookings add column if not exists booker_id uuid references public.member_profiles(id) on delete restrict;
alter table public.equipment_bookings add column if not exists status text not null default 'RESERVED'
  check (status in ('RESERVED', 'COLLECTED', 'CANCELLED'));
alter table public.equipment_loans add column if not exists borrower_id uuid references public.member_profiles(id) on delete restrict;
alter table public.equipment_loans add column if not exists booking_id text references public.equipment_bookings(id) on delete restrict;
create unique index if not exists one_loan_per_booking on public.equipment_loans(booking_id) where booking_id is not null;
create index if not exists equipment_bookings_member on public.equipment_bookings(booker_id);
create index if not exists equipment_loans_member on public.equipment_loans(borrower_id);

-- All changes go through one transactional, account-checked API.
-- Equipment row locking serializes bookings/pickups/returns for the same item.
create or replace function public.ddd_equipment_action(
  p_action text, p_id text, p_equipment_id text default null,
  p_booking_id text default null, p_start timestamptz default null,
  p_end timestamptz default null, p_purpose text default null,
  p_photo text default null, p_note text default null, p_issue boolean default false
) returns jsonb language plpgsql security definer set search_path = '' set timezone = 'Asia/Jakarta'
as $$
declare
  actor public.member_profiles;
  reservation public.equipment_bookings;
  loan public.equipment_loans;
  item_id text;
  result jsonb;
begin
  select * into actor from public.member_profiles where id = (select auth.uid());
  if not found then raise exception 'Masuk dengan profil anggota terlebih dahulu'; end if;
  if p_id is null or char_length(p_id) not between 1 and 150 then raise exception 'Identitas permintaan tidak valid'; end if;
  item_id := p_equipment_id;
  if p_action = 'return' then
    select equipment_id into item_id from public.equipment_loans where id = p_id;
  elsif p_action = 'cancel' or (p_action = 'borrow' and p_booking_id is not null) then
    select equipment_id into item_id from public.equipment_bookings where id = case when p_action = 'cancel' then p_id else p_booking_id end;
  end if;
  perform 1 from public.equipment where id = item_id for update;
  if not found then raise exception 'Barang atau jadwal tidak ditemukan. Muat ulang daftar.'; end if;

  if p_action in ('borrow', 'return') then
    if p_photo is null or p_photo not like 'storage://equipment-photos/' || actor.id::text || '/%'
      or not exists (select 1 from storage.objects o where o.bucket_id = 'equipment-photos'
        and o.name = substring(p_photo from char_length('storage://equipment-photos/') + 1)) then
      raise exception 'Unggah foto kondisi barang dari akun sendiri sebelum mengonfirmasi';
    end if;
    if p_action = 'return' and p_issue and coalesce(char_length(trim(p_note)), 0) = 0 then
      raise exception 'Jelaskan masalah barang pada catatan kondisi';
    end if;
  end if;

  if p_action = 'book' or p_action = 'borrow' then
    if p_start is null or p_end is null or p_end <= p_start or p_end <= now() then
      raise exception 'Periksa rentang waktu: selesai harus setelah mulai dan belum lewat';
    end if;
    if p_action = 'borrow' and p_start > now() + interval '1 minute' then
      raise exception 'Konfirmasi pengambilan saat barang benar-benar diambil; gunakan booking untuk jadwal mendatang';
    end if;
    if p_action = 'borrow' and p_booking_id is not null then
      select * into reservation from public.equipment_bookings where id = p_booking_id for update;
      if reservation.status <> 'RESERVED' or reservation.end_at::timestamptz <= now() then
        raise exception 'Booking sudah berakhir, dibatalkan, atau diambil';
      end if;
      if reservation.booker_id is distinct from actor.id and not actor.is_organizer then
        raise exception 'Hanya pemesan atau admin yang dapat mengonfirmasi pengambilan';
      end if;
    end if;
    if exists (select 1 from public.equipment_bookings b where b.equipment_id = item_id
      and b.status = 'RESERVED' and (p_booking_id is null or b.id <> p_booking_id)
      and b.start_at::timestamptz < p_end and b.end_at::timestamptz > p_start) then
      raise exception 'Jadwal bertabrakan dengan booking lain. Pilih rentang waktu berbeda.';
    end if;
    if exists (select 1 from public.equipment_loans l where l.equipment_id = item_id and l.status = 'BORROWED'
      and (p_action = 'borrow' or (l.picked_up_at::timestamptz < p_end and greatest(l.due_return_at::timestamptz, now()) > p_start))) then
      raise exception 'Barang masih dipinjam pada rentang waktu tersebut.';
    end if;
  end if;

  if p_action = 'book' then
    if p_purpose is null or char_length(trim(p_purpose)) not between 1 and 300 then raise exception 'Isi keperluan, maksimal 300 karakter'; end if;
    insert into public.equipment_bookings(id, equipment_id, booker_id, booker_name, purpose, start_at, end_at)
      values(p_id, item_id, actor.id, actor.name, trim(p_purpose), p_start::text, p_end::text)
      returning to_jsonb(equipment_bookings.*) into result;
  elsif p_action = 'borrow' then
    if p_photo is null or p_photo not like 'storage://equipment-photos/' || actor.id::text || '/%' then
      raise exception 'Unggah foto kondisi barang dari akun sendiri';
    end if;
    insert into public.equipment_loans(id, equipment_id, borrower_id, borrower_name, booking_id, status, picked_up_at, due_return_at, pickup_photo_url, pickup_condition_note)
      values(p_id, item_id, coalesce(reservation.booker_id, actor.id),
        case when reservation.booker_id is not null then (select name from public.member_profiles where id = reservation.booker_id) else actor.name end,
        p_booking_id, 'BORROWED', p_start::text, p_end::text, p_photo, left(p_note, 2000))
      returning to_jsonb(equipment_loans.*) into result;
    if p_booking_id is not null then update public.equipment_bookings set status = 'COLLECTED' where id = p_booking_id; end if;
  elsif p_action = 'return' then
    select * into loan from public.equipment_loans where id = p_id for update;
    if loan.status <> 'BORROWED' then raise exception 'Barang sudah dikembalikan'; end if;
    if loan.borrower_id is distinct from actor.id and not actor.is_organizer then raise exception 'Hanya peminjam atau admin yang dapat mengembalikan barang'; end if;
    if p_photo is null or p_photo not like 'storage://equipment-photos/' || actor.id::text || '/%' then raise exception 'Unggah foto kondisi pengembalian dari akun sendiri'; end if;
    update public.equipment_loans set status = case when p_issue then 'ISSUE_REPORTED' else 'RETURNED' end,
      returned_at = now(), return_photo_url = p_photo, return_condition_note = left(p_note, 2000)
      where id = p_id returning to_jsonb(equipment_loans.*) into result;
  elsif p_action = 'cancel' then
    select * into reservation from public.equipment_bookings where id = p_id for update;
    if reservation.booker_id is distinct from actor.id and not actor.is_organizer then raise exception 'Hanya pemesan atau admin yang dapat membatalkan booking'; end if;
    if reservation.status <> 'RESERVED' then raise exception 'Booking sudah dibatalkan atau diambil'; end if;
    update public.equipment_bookings set status = 'CANCELLED' where id = p_id
      returning to_jsonb(equipment_bookings.*) into result;
  else raise exception 'Tindakan tidak dikenal';
  end if;
  return result;
end;
$$;
revoke all on function public.ddd_equipment_action(text,text,text,text,timestamptz,timestamptz,text,text,text,boolean) from public, anon;
grant execute on function public.ddd_equipment_action(text,text,text,text,timestamptz,timestamptz,text,text,text,boolean) to authenticated;
-- RLS continues to allow members to read shared schedules; writes use the RPC.
revoke insert, update, delete on public.equipment_bookings, public.equipment_loans from authenticated;
drop policy if exists "Admin deletes equipment" on public.equipment;
create policy "Admin deletes equipment" on public.equipment as restrictive for delete to authenticated using (public.is_ddd_admin());
drop policy if exists "Member upload DDD photos" on storage.objects;
create policy "Member upload DDD photos" on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'equipment-photos' or (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Remove own unused equipment upload" on storage.objects;
create policy "Remove own unused equipment upload" on storage.objects for delete to authenticated using (
  bucket_id = 'equipment-photos' and (storage.foldername(name))[1] = (select auth.uid())::text
  and not exists (select 1 from public.equipment_loans l
    where l.pickup_photo_url = 'storage://equipment-photos/' || name or l.return_photo_url = 'storage://equipment-photos/' || name)
);
commit;

-- Records predating this migration keep NULL owner IDs and remain visible.
-- Admin may assign booker_id/borrower_id by matching the actual Auth UID manually.
-- Never automatically match names or grant ownership based on a display name.
