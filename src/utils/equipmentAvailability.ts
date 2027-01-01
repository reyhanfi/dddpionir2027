import { parseDateTime } from './dateTime';
import type { EquipmentBooking, EquipmentLoan, EquipmentStatus } from '../types';

export function equipmentAvailability(equipmentId: string, loans: EquipmentLoan[], bookings: EquipmentBooking[], now = Date.now()): { status: EquipmentStatus; booking?: EquipmentBooking } {
  const booking = bookings.filter(item => item.equipmentId === equipmentId && (!item.status || item.status === 'RESERVED') &&
    Number.isFinite(parseDateTime(item.startAt).getTime()) && parseDateTime(item.endAt).getTime() > now &&
    parseDateTime(item.endAt).getTime() > parseDateTime(item.startAt).getTime())
    .sort((a, b) => parseDateTime(a.startAt).getTime() - parseDateTime(b.startAt).getTime())[0];
  if (loans.some(item => item.equipmentId === equipmentId && item.status === 'BORROWED')) return { status: 'DIPINJAM', booking };
  return { status: booking && parseDateTime(booking.startAt).getTime() <= now ? 'DIBOOKING' : 'DI_SEKRE', booking };
}

export function conflictingBooking(bookings: EquipmentBooking[], equipmentId: string, start: string, end: string, pickupBookingId?: string) {
  return bookings.find(item => item.equipmentId === equipmentId && (!item.status || item.status === 'RESERVED')
    && item.id !== pickupBookingId && parseDateTime(start).getTime() < parseDateTime(item.endAt).getTime()
    && parseDateTime(end).getTime() > parseDateTime(item.startAt).getTime());
}
