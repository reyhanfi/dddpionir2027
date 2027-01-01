import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import ts from 'typescript';
async function load(file) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(file, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}
const { canManageRecord, myEquipmentActivity, timeRangeError } = await load('../src/utils/bookingFlow.ts');
const { authFeedback } = await load('../src/utils/authFeedback.ts');
test('identitas berbasis UID; baris lama tanpa UID hanya dikelola admin', () => {
  assert.equal(canManageRecord('a', 'a'), true);
  assert.equal(canManageRecord('a', 'b'), false);
  assert.equal(canManageRecord(undefined, 'a'), false);
  assert.equal(canManageRecord(undefined, 'admin', true), true);
  assert.equal(canManageRecord('a', undefined, true), false);
});
test('aktivitas sendiri menyaring UID, status, dan tanggal tanpa memakai nama', () => {
  const now = Date.parse('2027-01-01T09:00:00Z');
  const reservations = [
    { id: 'own', bookerId: 'a', bookerName: 'Sama', startAt: '2027-01-01T10:00Z', endAt: '2027-01-01T11:00Z' },
    { id: 'other', bookerId: 'b', bookerName: 'Sama', startAt: '2027-01-01T10:00Z', endAt: '2027-01-01T11:00Z' },
    { id: 'cancel', bookerId: 'a', status: 'CANCELLED', endAt: '2027-01-01T11:00Z' },
    { id: 'ended', bookerId: 'a', endAt: '2027-01-01T08:00Z' },
  ];
  const loans = [
    { id: 'late', borrowerId: 'a', status: 'BORROWED', dueReturnAt: '2027-01-01T08:00Z' },
    { id: 'done', borrowerId: 'a', status: 'RETURNED' },
    { id: 'other', borrowerId: 'b', status: 'BORROWED' },
  ];
  const result = myEquipmentActivity(reservations, loans, 'a', now);
  assert.deepEqual(result.bookings.map(b => b.id), ['own']);
  assert.deepEqual(result.loans.map(b => b.id), ['late']);
  assert.deepEqual(result.history.map(b => b.id), ['done']);
});
test('validasi membedakan booking masa depan dengan konfirmasi pengambilan sekarang', () => {
  const now = Date.parse('2027-01-01T09:00Z');
  assert.equal(timeRangeError('2027-01-01T10:00Z', '2027-01-01T11:00Z', false, now), '');
  assert.match(timeRangeError('2027-01-01T10:00Z', '2027-01-01T11:00Z', true, now), /booking/);
  assert.equal(timeRangeError('2027-01-01T09:00Z', '2027-01-01T11:00Z', true, now), '');
  assert.match(timeRangeError('2027-01-01T09:00Z', '2027-01-01T09:00Z', false, now), /setelah/);
  assert.match(timeRangeError('invalid', 'invalid', false, now), /Isi/);
});
test('pesan Auth membedakan batas email, email belum terkonfirmasi, dan kredensial salah', () => {
  assert.match(authFeedback({ code: 'over_email_send_rate_limit' }), /Batas pengiriman email/);
  assert.match(authFeedback({ code: 'email_not_confirmed' }), /belum dikonfirmasi/);
  assert.match(authFeedback({ code: 'invalid_credentials' }), /Lupa kata sandi/);
  assert.match(authFeedback({ status: 429 }), /Terlalu banyak/);
  assert.equal(authFeedback({ message: 'secret upstream details' }).includes('secret'), false);
});
