import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadTs } from './load-ts.mjs';
const { parseDateTime, hasDateTime } = await loadTs(new URL('../src/utils/dateTime.ts', import.meta.url));
const { formatBookingRange, overlapsCalendarDay, layoutBookingWeek } = await loadTs(new URL('../src/utils/bookingCalendar.ts', import.meta.url));
const { formatDateTimeId, isOverdueDate } = await loadTs(new URL('../src/utils/labels.ts', import.meta.url));
const { equipmentAvailability, conflictingBooking } = await loadTs(new URL('../src/utils/equipmentAvailability.ts', import.meta.url));
const { myEquipmentActivity, timeRangeError } = await loadTs(new URL('../src/utils/bookingFlow.ts', import.meta.url));

test('PostgreSQL offsets and microseconds retain the same instant as ISO timestamps', () => {
  for (const value of ['2027-01-02 09:00:00+07', '2027-01-02 09:00:00+0700', '2027-01-02 09:00:00+07:00', '2027-01-02T09:00:00+07:00', '2027-01-02T02:00:00Z']) {
    assert.equal(parseDateTime(value).toISOString(), '2027-01-02T02:00:00.000Z', value);
    assert.equal(hasDateTime(value), true);
  }
  assert.equal(parseDateTime('2027-01-02 09:00:00.123456+07').toISOString(), '2027-01-02T02:00:00.123Z');
  assert.equal(parseDateTime('2027-01-02 09:00:00-05').toISOString(), '2027-01-02T14:00:00.000Z');
});

test('local dates and datetime inputs preserve local calendar fields', () => {
  assert.equal(parseDateTime('2027-01-02').getTime(), new Date(2027, 0, 2).getTime());
  assert.equal(parseDateTime('2027-01-02T09:15').getTime(), new Date(2027, 0, 2, 9, 15).getTime());
  assert.equal(hasDateTime('2027-01-02'), false);
  for (const value of ['', 'invalid', '2027-13-02', '2027-01-02T25:00', '2027-01-02 09:00:00+99']) assert.ok(Number.isNaN(parseDateTime(value).getTime()), value);
});

const start = '2027-01-02 09:00:00+07';
const end = '2027-01-03 10:00:00+07';
const isoStart = '2027-01-02T09:00:00+07:00';
const isoEnd = '2027-01-03T10:00:00+07:00';
const booking = { id: 'b', equipmentId: 'camera', bookerId: 'user', status: 'RESERVED', startAt: start, endAt: end };

test('booking ranges and date labels display existing SQL timestamps like ISO values', () => {
  assert.equal(formatBookingRange(start, end), formatBookingRange(isoStart, isoEnd));
  assert.notEqual(formatBookingRange(start, end), 'Jadwal belum valid');
  assert.equal(formatDateTimeId(start), formatDateTimeId(isoStart));
  assert.equal(isOverdueDate('2020-01-02 09:00:00+07'), true);
  assert.equal(isOverdueDate('2099-01-02 09:00:00+07'), false);
});

test('calendar overlap and lanes accept database timestamps across midnight and year boundaries', () => {
  const day = new Date(2027, 0, 2);
  assert.equal(overlapsCalendarDay(start, end, day), overlapsCalendarDay(isoStart, isoEnd, day));
  const week = Array.from({ length: 7 }, (_, i) => new Date(2026, 11, 28 + i));
  const sql = { id: 'year', startAt: '2026-12-31 20:00:00+07', endAt: '2027-01-02 00:00:00+07' };
  const iso = { ...sql, startAt: '2026-12-31T20:00:00+07:00', endAt: '2027-01-02T00:00:00+07:00' };
  const geometry = result => result.spans.map(({ event, ...span }) => span);
  assert.deepEqual(geometry(layoutBookingWeek(week, [sql])), geometry(layoutBookingWeek(week, [iso])));
  assert.ok(layoutBookingWeek(week, [sql]).spans.length > 0);
});

test('availability, conflicts, pickup validation and personal activity agree on database timestamps', () => {
  const now = Date.parse('2027-01-02T03:00:00Z');
  assert.equal(equipmentAvailability('camera', [], [booking], now).status, 'DIBOOKING');
  assert.equal(equipmentAvailability('camera', [], [booking], Date.parse('2027-01-03T03:00:00Z')).status, 'DI_SEKRE');
  assert.equal(conflictingBooking([booking], 'camera', '2027-01-02T12:00:00+07:00', '2027-01-02T13:00:00+07:00')?.id, 'b');
  assert.equal(conflictingBooking([booking], 'camera', isoEnd, '2027-01-03T11:00:00+07:00'), undefined);
  assert.equal(timeRangeError(start, end, true, now), '');
  assert.equal(myEquipmentActivity([booking], [], 'user', now).bookings[0]?.id, 'b');
});
