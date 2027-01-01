import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
const { outputText } = ts.transpileModule(readFileSync(new URL('../src/utils/equipmentAvailability.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
const { equipmentAvailability, conflictingBooking } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
const booking = { id: 'booking', equipmentId: 'camera', bookerName: 'Ayu', startAt: '2027-01-01T08:00:00', endAt: '2027-01-01T17:00:00' };
const at = value => new Date(`2027-01-01T${value}:00`).getTime();

test('booking aktif mengubah status menjadi Dibooking meskipun alat belum diambil', () => {
  assert.equal(equipmentAvailability('camera', [], [booking], at('09:00')).status, 'DIBOOKING');
  assert.equal(equipmentAvailability('camera', [], [booking], at('08:00')).status, 'DIBOOKING');
});
test('booking mendatang tetap di sekre dengan jadwal berikutnya, dan booking berakhir tidak menahan alat', () => {
  const next = equipmentAvailability('camera', [], [booking], at('07:59'));
  assert.equal(next.status, 'DI_SEKRE'); assert.equal(next.booking.id, booking.id);
  const ended = equipmentAvailability('camera', [], [booking], at('17:00'));
  assert.equal(ended.status, 'DI_SEKRE'); assert.equal(ended.booking, undefined);
});
test('peminjaman aktif diprioritaskan dan booking alat lain tidak memengaruhi status', () => {
  assert.equal(equipmentAvailability('camera', [{ equipmentId: 'camera', status: 'BORROWED' }], [booking], at('09:00')).status, 'DIPINJAM');
  assert.equal(equipmentAvailability('tripod', [], [booking], at('09:00')).status, 'DI_SEKRE');
});
test('rentang pinjam yang menabrak booking orang lain ditolak, batas akhir tidak tumpang tindih', () => {
  assert.equal(conflictingBooking([booking], 'camera', '2027-01-01T09:00', '2027-01-01T10:00', 'Budi').id, booking.id);
  assert.equal(conflictingBooking([booking], 'camera', '2027-01-01T17:00', '2027-01-01T18:00', 'Budi'), undefined);
  assert.equal(conflictingBooking([booking], 'camera', '2027-01-01T09:00', '2027-01-01T10:00', ' ayu ').id, booking.id);
  assert.equal(conflictingBooking([booking], 'camera', '2027-01-01T09:00', '2027-01-01T10:00', booking.id), undefined);
});

test('booking yang sudah diambil atau dibatalkan tidak lagi menahan barang', () => {
  for (const status of ['COLLECTED', 'CANCELLED']) {
    assert.equal(equipmentAvailability('camera', [], [{ ...booking, status }], at('09:00')).status, 'DI_SEKRE');
    assert.equal(conflictingBooking([{ ...booking, status }], 'camera', '2027-01-01T09:00', '2027-01-01T10:00'), undefined);
  }
});
