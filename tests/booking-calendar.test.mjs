import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import ts from 'typescript';
const { outputText } = ts.transpileModule(readFileSync(new URL('../src/utils/bookingCalendar.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const { layoutBookingWeek, overlapsCalendarDay, formatBookingRange } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const day = value => new Date(`${value}T00:00:00`);
const week = [null, null, null, null, day('2027-01-01'), day('2027-01-02'), day('2027-01-03')];
const event = (id, startAt = '2027-01-01T09:00', endAt = '2027-01-02T10:00') => ({ id, startAt, endAt });

test('baris rentang mengikuti tanggal, dan akhir tengah malam tidak memenuhi hari berikutnya', () => {
  const result = layoutBookingWeek(week, [event('a', '2027-01-01T09:00', '2027-01-02T00:00')]);
  assert.deepEqual(result.spans.map(({ startCol, endCol, startsHere, endsHere }) => ({ startCol, endCol, startsHere, endsHere })),
    [{ startCol: 4, endCol: 4, startsHere: true, endsHere: true }]);
  assert.equal(overlapsCalendarDay('2027-01-01T09:00', '2027-01-02T00:00', day('2027-01-02')), false);
});

test('banyak alat ditumpuk tanpa tabrakan, kelebihan dihitung per tanggal', () => {
  const events = Array.from({ length: 5 }, (_, i) => event(String(i)));
  const result = layoutBookingWeek(week, events, 3);
  assert.equal(result.laneCount, 3);
  assert.deepEqual(result.spans.map(s => s.lane), [0, 1, 2]);
  assert.deepEqual(result.hiddenByDay, [0, 0, 0, 0, 2, 2, 0]);
  const overflow = layoutBookingWeek(week, [...events, event('sunday', '2027-01-03T08:00', '2027-01-03T10:00')]);
  assert.equal(overflow.spans.find(s => s.event.id === 'sunday').lane, 0);
  assert.equal(overflow.hiddenByDay[6], 0);
});

test('rentang lintas minggu/tahun tetap tersambung dan potongan awal/akhir ditandai', () => {
  const source = event('long', '2026-12-30T09:00', '2027-01-05T10:00');
  const first = layoutBookingWeek(week, [source]).spans[0];
  assert.equal(first.startCol, 4); assert.equal(first.endCol, 6);
  assert.equal(first.startsHere, false); assert.equal(first.endsHere, false);
  const next = Array.from({ length: 7 }, (_, i) => new Date(2027, 0, 4 + i));
  const last = layoutBookingWeek(next, [source]).spans[0];
  assert.equal(last.startCol, 0); assert.equal(last.endCol, 1);
  assert.equal(last.startsHere, false); assert.equal(last.endsHere, true);
});

test('urutan input tidak mengubah penempatan; rentang rusak tidak ditampilkan', () => {
  const input = [event('b'), event('a')];
  assert.deepEqual(layoutBookingWeek(week, input), layoutBookingWeek(week, [...input].reverse()));
  assert.equal(layoutBookingWeek(week, [event('bad', 'invalid', 'invalid'), event('backwards', '2027-01-02T10:00', '2027-01-01T09:00')]).spans.length, 0);
});

test('keterangan rentang menyertakan tanggal, jam, dan tahun kedua ujung', () => {
  const range = formatBookingRange('2026-12-31T09:00', '2027-01-02T10:00');
  assert.match(range, /31/); assert.match(range, /2026/); assert.match(range, /2027/);
  assert.match(range, /09[.:]00/); assert.match(range, /10[.:]00/); assert.match(range, /→/);
  assert.match(formatBookingRange('2027-01-01T09:00', '2027-01-01T10:00'), /09[.:]00–10[.:]00/);
});
