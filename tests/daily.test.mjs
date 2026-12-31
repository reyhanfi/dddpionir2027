import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import ts from 'typescript';

const { outputText } = ts.transpileModule(readFileSync(new URL('../src/utils/daily.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const { dayKey, shiftDay, weekStart, streakStats, validateAttendance, validateDailyPhotoLimit, dailyPhotoCount, streakRanking, ownerRanking, resolveAttendanceNames, MAX_DAILY_PHOTOS } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

test('nama katalog mengikuti UID profil tanpa mencampur akun bernama sama', () => {
  const players = [{ id: 'a', name: 'Nama Baru' }, { id: 'b', name: 'Nama Lama' }];
  const entries = [
    { playerId: 'a', name: 'Nama Lama', day: '2027-01-01', photoUrl: 'foto-a', subdivision: 'INTERNAL' },
    { playerId: 'b', name: 'Nama Lama', day: '2027-01-01', photoUrl: 'foto-b', subdivision: 'DESIGN' },
    { playerId: 'historical', name: 'Arsip', day: '2026-12-31', photoUrl: 'foto-c', subdivision: 'DEKOR' },
  ];
  const result = resolveAttendanceNames(players, entries);
  assert.deepEqual(result.map(row => row.name), ['Nama Baru', 'Nama Lama', 'Arsip']);
  assert.deepEqual(result[0], { ...entries[0], name: 'Nama Baru' });
  assert.equal(entries[0].name, 'Nama Lama');
});

test('tanggal berganti tepat tengah malam WIB, termasuk pergantian tahun', () => {
  assert.equal(dayKey(new Date('2026-12-31T16:59:59Z')), '2026-12-31');
  assert.equal(dayKey(new Date('2026-12-31T17:00:00Z')), '2027-01-01');
  assert.equal(shiftDay('2027-01-01', -1), '2026-12-31');
});

test('event Senin–Minggu tetap benar di batas tahun', () => {
  assert.equal(weekStart('2027-01-03'), '2026-12-28');
  assert.equal(weekStart('2027-01-04'), '2027-01-04');
});

test('streak mempertahankan kemarin, mengabaikan duplikat, dan reset setelah terlewat', () => {
  const days = ['2026-12-28', '2026-12-29', '2026-12-29', '2026-12-30'];
  assert.deepEqual(streakStats(days, '2026-12-31'), { current: 3, best: 3 });
  assert.deepEqual(streakStats(days, '2027-01-01'), { current: 0, best: 3 });
  assert.deepEqual(streakStats([...days, '2027-01-01'], '2027-01-01'), { current: 1, best: 3 });
  assert.deepEqual(streakStats([], '2027-01-01'), { current: 0, best: 0 });
});

test('peringkat menghitung streak mingguan terpanjang, bukan total kehadiran', () => {
  const players = [{ id: 'a', name: 'Ayu' }, { id: 'b', name: 'Bima' }];
  const completions = [
    ...['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-31'].map(day => ({ playerId: 'a', day })),
    ...['2026-12-28', '2026-12-29', '2026-12-30'].map(day => ({ playerId: 'b', day })),
    { playerId: 'a', day: '2027-01-02' },
  ];
  assert.deepEqual(streakRanking(players, completions, '2026-12-28', '2026-12-31').map(p => [p.id, p.score]), [['b', 3], ['a', 2]]);
  assert.equal(streakRanking(players, completions, '2027-01-04', '2027-01-04').length, 0);
});

test('pemilik digabung, pengembalian tetap dihitung, batas WIB dan duplikat disaring', () => {
  const equipment = [{ id: '1', ownerName: '  Ayu  Putri ' }, { id: '2', ownerName: 'ayu putri' }, { id: '3', ownerName: 'Bima' }];
  const loans = [
    { id: 'a', equipmentId: '1', pickedUpAt: '2026-12-27T17:00:00Z', status: 'RETURNED' },
    { id: 'b', equipmentId: '2', pickedUpAt: '2027-01-03T16:59:59Z', status: 'BORROWED' },
    { id: 'b', equipmentId: '2', pickedUpAt: '2027-01-03T16:59:59Z' },
    { id: 'c', equipmentId: '3', pickedUpAt: '2027-01-03T17:00:00Z' },
    { id: 'd', equipmentId: '1', pickedUpAt: '2026-12-27T16:59:59Z' },
    { id: 'e', equipmentId: 'missing', pickedUpAt: '2026-12-29T00:00:00Z' },
    { id: 'f', equipmentId: '1', pickedUpAt: 'invalid' },
  ];
  const result = ownerRanking(equipment, loans, '2026-12-28', '2027-01-03');
  assert.equal(result.length, 1);
  assert.equal(result[0].name, 'Ayu Putri');
  assert.equal(result[0].score, 2);
  assert.equal(result[0].items.size, 2);
});

test('maksimal 3 foto absen per akun per hari', () => {
  const entries = [
    { playerId: 'a', day: '2027-01-01', slot: 1 },
    { playerId: 'a', day: '2027-01-01', slot: 2 },
    { playerId: 'a', day: '2027-01-01', slot: 3 },
    { playerId: 'a', day: '2026-12-31', slot: 1 },
    { playerId: 'b', day: '2027-01-01', slot: 1 },
  ];
  assert.equal(MAX_DAILY_PHOTOS, 3);
  assert.equal(dailyPhotoCount(entries, 'a', '2027-01-01'), 3);
  assert.equal(dailyPhotoCount(entries, 'a', '2026-12-31'), 1);
  assert.doesNotThrow(() => validateDailyPhotoLimit(2));
  assert.throws(() => validateDailyPhotoLimit(3), /Batas 3 foto/);
});

test('absen wajib nama, subdivisi valid, foto WebP, dan tanggal hari ini', () => {
  const photo = 'data:image/webp;base64,/9j/2Q==';
  assert.doesNotThrow(() => validateAttendance('Ayu', 'DESIGN', photo, '2026-12-31', '2026-12-31'));
  assert.doesNotThrow(() => validateAttendance('Koordinator', 'INTERNAL', photo, '2026-12-31', '2026-12-31'));
  assert.throws(() => validateAttendance(' ', 'DESIGN', photo, '2026-12-31', '2026-12-31'), /nama/);
  assert.throws(() => validateAttendance('Ayu', 'OTHER', photo, '2026-12-31', '2026-12-31'), /subdivisi/);
  assert.throws(() => validateAttendance('Ayu', 'DESIGN', '', '2026-12-31', '2026-12-31'), /foto/);
  assert.throws(() => validateAttendance('Ayu', 'DESIGN', 'https://example.com/photo.jpg', '2026-12-31', '2026-12-31'), /foto/);
  assert.throws(() => validateAttendance('Ayu', 'DESIGN', photo, '2026-12-30', '2026-12-31'), /berganti/);
  assert.throws(() => validateAttendance('Ayu', 'DESIGN', 'data:image/webp;base64,' + 'A'.repeat(2800000), '2026-12-31', '2026-12-31'), /besar/);
});
