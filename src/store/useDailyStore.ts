import { hasSignedInProfile, requireSignedInProfile } from '../utils/access';
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { readLocalAttendance, saveLocalAttendance } from '../lib/attendanceStorage';
import { DailyCompletion, DailyPlayer, dayKey, validateAttendance, validateDailyPhotoLimit, dailyPhotoCount, resolveAttendanceNames } from '../utils/daily';
import { Subdivision } from '../types';
import { useAccount } from './AccountContext';

export const attendanceUsesDrive = import.meta.env.VITE_ATTENDANCE_STORAGE === 'drive';

const KEY = 'ddd_attendance_profile_v1';
interface Profile extends DailyPlayer { subdivision?: Subdivision }
function initialProfile(): Profile {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (typeof data?.id === 'string' && typeof data?.name === 'string') return data;
  } catch { /* Invalid profile: start a new guest identity. */ }
  return { id: crypto.randomUUID(), name: '' };
}

async function readCloudRows(table: 'attendance_profiles' | 'attendance_entries') {
  if (!supabase) return [];
  const rows: Record<string, any>[] = [];
  for (let from = 0; ; from += 500) {
    let query = table === 'attendance_profiles'
      ? supabase.rpc('get_ddd_attendance_profiles').order('id')
      : supabase.from(table).select('*').order('player_id');
    if (table === 'attendance_entries') query = query.order('day');
    const result = await query.range(from, from + 499);
    if (result.error) throw new Error(table === 'attendance_profiles'
      ? 'Nama peserta belum bisa dimuat. Periksa migrasi supabase/sync-member-names.sql.'
      : 'Absen belum tersambung. Periksa migrasi tabel absen, lalu coba lagi.');
    rows.push(...result.data);
    if (result.data.length < 500) break;
  }
  return rows;
}

export function useDailyStore() {
  const account = useAccount();
  const authorized = hasSignedInProfile(account.user, account.profile);
  const accountId = useRef<string | null>(null);
  accountId.current = authorized ? account.user!.id : null;
  const [localPlayer, setPlayer] = useState(initialProfile);
  const player: Profile = account.profile ?? (account.user ? { id: account.user.id, name: '' } : supabase ? { id: '', name: '' } : localPlayer);
  const [players, setPlayers] = useState<DailyPlayer[]>([]);
  const [completions, setCompletions] = useState<DailyCompletion[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const savingRef = useRef(false);
  const hasLoaded = useRef(false);
  const channelTopic = useRef(`attendance-events-${crypto.randomUUID()}`).current;

  const refresh = useCallback(async () => {
    const identity = accountId.current;
    if (!supabase || !authorized || !identity) { setPlayers([]); setCompletions([]); setLoading(false); return; }
    setLoading(!hasLoaded.current);
    try {
      if (supabase) {
        const [p, c] = await Promise.all([readCloudRows('attendance_profiles'), readCloudRows('attendance_entries')]);
        if (accountId.current !== identity) return;
        const photoRevision = Date.now();
        const people = p.map(row => ({ id: row.id, name: row.name }));
        setPlayers(people);
        setCompletions(resolveAttendanceNames(people, c.map(row => ({ id: row.id, playerId: row.player_id, day: row.day, slot: row.slot, name: row.name, subdivision: row.subdivision,
          photoUrl: row.photo_drive_id ? `/api/attendance-photo?id=${encodeURIComponent(row.photo_drive_id)}&v=${photoRevision}` : `storage://attendance-photos/${row.photo_path}` }))));
      } else {
        const entries = await readLocalAttendance();
        setCompletions(entries);
        setPlayers([...new Map(entries.map(entry => [entry.playerId, { id: entry.playerId, name: entry.name }])).values()]);
      }
      hasLoaded.current = true;
      setError('');
    } catch (err) { setError(err instanceof Error ? err.message : 'Gagal memuat absen. Coba lagi.'); }
    finally { setLoading(false); }
  }, [authorized, account.user?.id]);

  useEffect(() => {
    void refresh();
    const client = supabase;
    if (!authorized) return;
    const channel = client?.channel(channelTopic)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance_entries' }, () => void refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance_profiles' }, () => void refresh())
      .subscribe();
    const visible = () => { if (document.visibilityState === 'visible') void refresh(); };
    const storage = (event: StorageEvent) => { if (event.key === 'ddd_attendance_updated') void refresh(); };
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('storage', storage);
    return () => {
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('storage', storage);
      if (client && channel) void client.removeChannel(channel);
    };
  }, [refresh, channelTopic]);

  async function complete(name: string, subdivision: Subdivision, photoUrl: string, day: string) {
    if (savingRef.current) return false;
    requireSignedInProfile(account.user, account.profile);
    name = account.profile?.name ?? name;
    subdivision = account.profile?.subdivision ?? subdivision;
    validateAttendance(name, subdivision, photoUrl, day);
    const profile = { ...player, name: name.trim(), subdivision };
    const used = new Set(completions.filter(entry => entry.playerId === profile.id && entry.day === day).map(entry => entry.slot ?? 1));
    validateDailyPhotoLimit(used.size);
    const slot = [1, 2, 3].find(s => !used.has(s)) ?? 4;
    savingRef.current = true;
    setSaving(true);
    try {
      // Persist identity before the photo, so a storage failure cannot orphan the participant.
      try { localStorage.setItem(KEY, JSON.stringify(profile)); }
      catch { throw new Error('Izinkan penyimpanan browser agar identitas dan streak kamu tetap tersimpan.'); }
      if (supabase && attendanceUsesDrive) {
        const { data } = await supabase.auth.getSession();
        if (!data.session) throw new Error('Sesi berakhir. Silakan masuk lagi.');
        const response = await fetch('/api/attendance-photo', {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session.access_token}` },
          body: JSON.stringify({ playerId: profile.id, name: profile.name, subdivision, day, photoUrl }),
        });
        if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('Server Drive belum tersedia. Gunakan deployment Vercel atau vercel dev untuk integrasi Drive.');
        const result = await response.json();
        if (!response.ok || !result.saved) throw new Error(result.error || 'Foto belum tersimpan di Drive. Coba lagi.');
      } else if (supabase) {
        const bytes = Uint8Array.from(atob(photoUrl.split(',')[1]), char => char.charCodeAt(0));
        const path = `${profile.id}/${day}${slot > 1 ? `-${slot}` : ''}.webp`;
        const uploaded = await supabase.storage.from('attendance-photos').upload(path, new Blob([bytes], { type: 'image/webp' }), { contentType: 'image/webp', upsert: false });
        // A previous successful upload can be reused if the final RPC had failed.
        if (uploaded.error && !/already exists|duplicate/i.test(uploaded.error.message)) {
          throw new Error(`Foto gagal diunggah: ${uploaded.error.message}`);
        }
        if (day !== dayKey()) throw new Error('Hari sudah berganti. Buka kembali absen hari ini.');
        const result = await supabase.rpc('submit_attendance', { p_player_id: profile.id, p_name: profile.name, p_subdivision: subdivision, p_day: day, p_photo_path: path });
        if (result.error) {
          throw new Error(`Absen belum tersimpan: ${result.error.message}`);
        }
      } else {
        await saveLocalAttendance({ id: `${profile.id}-${day}-${slot}`, playerId: profile.id, day, slot, name: profile.name, subdivision, photoUrl });
      }
      setPlayer(profile);
      try { localStorage.setItem('ddd_attendance_updated', String(Date.now())); } catch { /* Identity is already saved. */ }
      await refresh();
      return true;
    } finally { savingRef.current = false; setSaving(false); }
  }

  return { player, players, completions, loading, saving, error, complete, refresh };
}
