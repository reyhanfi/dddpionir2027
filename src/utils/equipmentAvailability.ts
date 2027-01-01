import type { EquipmentBooking, EquipmentLoan, EquipmentStatus } from '../types';

export function equipmentAvailability(equipmentId: string, loans: EquipmentLoan[], bookings: EquipmentBooking[], now = Date.now()): { status: EquipmentStatus; booking?: EquipmentBooking } {
  const booking = bookings.filter(item => item.equipmentId === equipmentId && (!item.status || item.status === 'RESERVED') &&
    Number.isFinite(new Date(item.startAt).getTime()) && new Date(item.endAt).getTime() > now &&
    new Date(item.endAt).getTime() > new Date(item.startAt).getTime())
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())[0];
  if (loans.some(item => item.equipmentId === equipmentId && item.status === 'BORROWED')) return { status: 'DIPINJAM', booking };
  return { status: booking && new Date(booking.startAt).getTime() <= now ? 'DIBOOKING' : 'DI_SEKRE', booking };
}

export function conflictingBooking(bookings: EquipmentBooking[], equipmentId: string, start: string, end: string, pickupBookingId?: string) {
  return bookings.find(item => item.equipmentId === equipmentId && (!item.status || item.status === 'RESERVED')
    && item.id !== pickupBookingId && new Date(start).getTime() < new Date(item.endAt).getTime()
    && new Date(end).getTime() > new Date(item.startAt).getTime());
}
