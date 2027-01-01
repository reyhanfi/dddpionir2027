import { parseDateTime } from './dateTime';
import type { EquipmentBooking, EquipmentLoan } from '../types';

export const isReserved = (booking: EquipmentBooking) => !booking.status || booking.status === 'RESERVED';
export function canManageRecord(ownerId: string | undefined, userId: string | undefined, admin = false) {
  return Boolean(userId && (admin || ownerId === userId));
}
export function timeRangeError(start: string, end: string, pickup = false, now = Date.now()) {
  const a = parseDateTime(start).getTime(), b = parseDateTime(end).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 'Isi tanggal dan jam mulai serta selesai.';
  if (b <= a) return 'Waktu kembali harus setelah waktu mulai.';
  if (pickup && a > now + 60000) return 'Konfirmasi pengambilan saat barang benar-benar diambil. Untuk jadwal mendatang, gunakan booking.';
  if (b <= now) return 'Pilih waktu selesai yang belum lewat.';
  return '';
}
export function myEquipmentActivity(bookings: EquipmentBooking[], loans: EquipmentLoan[], userId: string, now = Date.now()) {
  return {
    bookings: bookings.filter(b => b.bookerId === userId && isReserved(b) && parseDateTime(b.endAt).getTime() > now)
      .sort((a,b) => parseDateTime(a.startAt).getTime() - parseDateTime(b.startAt).getTime()),
    loans: loans.filter(l => l.borrowerId === userId && l.status === 'BORROWED')
      .sort((a,b) => parseDateTime(a.dueReturnAt).getTime() - parseDateTime(b.dueReturnAt).getTime()),
    history: loans.filter(l => l.borrowerId === userId && l.status !== 'BORROWED'),
  };
}
