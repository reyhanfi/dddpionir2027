import { parseDateTime } from './dateTime';
import { Equipment, EquipmentLoan, Subdivision } from '../types';

export interface DailyPlayer { id: string; name: string }
export const MAX_DAILY_PHOTOS = 3;
export interface DailyCompletion { id?: string; playerId: string; day: string; slot?: number; photoUrl: string; name: string; subdivision: Subdivision }
export function completionKey(entry: DailyCompletion): string {
  return entry.id || `${entry.playerId}-${entry.day}-${entry.slot ?? entry.photoUrl}`;
}
export function dailyPhotoCount(entries: DailyCompletion[], playerId: string, day: string): number {
  return entries.filter(entry => entry.playerId === playerId && entry.day === day).length;
}
export function resolveAttendanceNames(players: DailyPlayer[], completions: DailyCompletion[]): DailyCompletion[] {
  const names = new Map(players.map(player => [player.id, player.name]));
  return completions.map(entry => ({ ...entry, name: names.get(entry.playerId) ?? entry.name }));
}
const DAY_MS = 86400000;

export function dayKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  return ['year', 'month', 'day'].map(type => parts.find(p => p.type === type)!.value).join('-');
}

export function shiftDay(day: string, amount: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + amount * DAY_MS).toISOString().slice(0, 10);
}

export function weekStart(day: string): string {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return shiftDay(day, -((weekday + 6) % 7));
}

export function streakStats(days: string[], today: string) {
  const unique = [...new Set(days)].filter(day => day <= today).sort();
  const completed = new Set(unique);
  let current = 0;
  let cursor = completed.has(today) ? today : shiftDay(today, -1);
  while (completed.has(cursor)) { current++; cursor = shiftDay(cursor, -1); }
  let best = 0;
  let run = 0;
  let previous = '';
  for (const day of unique) {
    run = previous && shiftDay(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return { current, best };
}

export function validateAttendance(name: string, subdivision: string, photoUrl: string, day: string, today = dayKey()) {
  if (day !== today) throw new Error('Hari sudah berganti. Buka kembali absen hari ini.');
  if (!name.trim() || name.trim().length > 40) throw new Error('Isi nama peserta, maksimal 40 karakter.');
  if (!['DESIGN', 'DEKOR', 'EDITING', 'DOKUM', 'INTERNAL'].includes(subdivision)) throw new Error('Pilih subdivisi kamu.');
  if (!/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(photoUrl)) throw new Error('Ambil atau unggah foto wajah sebelum mengirim absen (format WebP).');
  if (photoUrl.length > 2800000) throw new Error('Foto terlalu besar. Ambil ulang dengan ukuran lebih kecil.');
}

export function validateDailyPhotoLimit(used: number) {
  if (used >= MAX_DAILY_PHOTOS) throw new Error(`Batas ${MAX_DAILY_PHOTOS} foto absen per hari sudah tercapai.`);
}

export function streakRanking(players: DailyPlayer[], completions: DailyCompletion[], start: string, today: string) {
  return players.map(player => ({
    ...player,
    score: streakStats(completions.filter(c => c.playerId === player.id && c.day >= start && c.day <= today).map(c => c.day), today).best,
  })).filter(p => p.score > 0).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'id'));
}

export function ownerRanking(equipment: Equipment[], loans: EquipmentLoan[], start: string, end: string) {
  const owners = new Map<string, { id: string; name: string; score: number; items: Set<string> }>();
  const byId = new Map(equipment.map(eq => [eq.id, eq]));
  const seen = new Set<string>();
  for (const loan of loans) {
    const pickedUp = parseDateTime(loan.pickedUpAt);
    if (Number.isNaN(pickedUp.getTime()) || seen.has(loan.id)) continue;
    seen.add(loan.id);
    const day = dayKey(pickedUp);
    if (day < start || day > end) continue;
    const eq = byId.get(loan.equipmentId);
    if (!eq?.ownerName.trim()) continue;
    const name = eq.ownerName.trim().replace(/\s+/g, ' ');
    const id = name.toLocaleLowerCase('id');
    const owner = owners.get(id) ?? { id, name, score: 0, items: new Set<string>() };
    owner.score++;
    owner.items.add(eq.id);
    owners.set(id, owner);
  }
  return [...owners.values()].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'id'));
}
