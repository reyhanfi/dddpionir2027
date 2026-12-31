import { useModalMotion } from './useModalMotion';
import { useEffect, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Flame, Camera, Trophy, X } from 'lucide-react';
import { useDailyStore } from '../store/useDailyStore';
import { useAccount } from '../store/AccountContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { HeroCarousel } from './HeroCarousel';
import { CameraCapture } from './CameraCapture';
import { AttendanceCatalog } from './AttendanceCatalog';
import { RankingsSkeleton, StreakSkeleton } from './Skeleton';
import { SUBDIVISIONS, SUBDIVISION_META } from '../utils/labels';
import { Equipment, EquipmentLoan, Subdivision } from '../types';
import { dayKey, ownerRanking, shiftDay, streakRanking, streakStats, weekStart } from '../utils/daily';

function shortDate(day: string) {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export function CommunityDashboard({ equipment, loans }: { equipment: Equipment[]; loans: EquipmentLoan[] }) {
  const daily = useDailyStore();
  const account = useAccount();
  const [today, setToday] = useState(dayKey);
  const [offset, setOffset] = useState(0);
  const [tab, setTab] = useState<'streak' | 'owners'>('streak');
  const [playing, setPlaying] = useState(false);
  const [name, setName] = useState(daily.player.name);
  const [subdivision, setSubdivision] = useState<Subdivision | ''>(daily.player.subdivision || '');
  const [photo, setPhoto] = useState('');
  const [catalogDate, setCatalogDate] = useState(dayKey);
  const [message, setMessage] = useState('');
  const attendanceMotion = useModalMotion(() => setPlaying(false), { open: playing, blocked: daily.saving });
  const start = shiftDay(weekStart(today), offset * 7);
  const end = shiftDay(start, 6);
  const myDays = daily.completions.filter(c => c.playerId === daily.player.id).map(c => c.day);
  const stats = streakStats(myDays, today);
  const done = myDays.includes(today);
  const streaks = streakRanking(daily.players, daily.completions, start, today);
  const owners = ownerRanking(equipment, loans, start, end);
  const rows = tab === 'streak' ? streaks : owners;
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(weekStart(today), i));

  useEffect(() => {
    const timer = window.setInterval(() => setToday(dayKey()), 15000);
    const onVisible = () => setToday(dayKey());
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, []);
  useEffect(() => { setPhoto(''); setCatalogDate(today); setMessage(''); setPlaying(false); }, [today]);


  return <div className="community-dashboard">
    <section className="hero-streak-layout" aria-label="Momen DDD dan streak harian">
      <section className="ddd-memories" aria-label="Galeri kenangan DDD">
        <HeroCarousel />
        <div className="memories-copy"><h2>DDD PIONIR Gadjah Mada 2027</h2></div>
      </section>
      <div className="streak-panel">
        {daily.loading || (account.loading && !account.profile) ? <StreakSkeleton /> : <>
        <div className="streak-heading"><Flame size={20} /><span>Streak kamu</span></div>
        <div className="streak-number">{stats.current}<span>hari</span></div>
        <div className="week-track" aria-label="Progres absen minggu ini">
          {days.map((day, i) => <div key={day} className="week-day" data-done={myDays.includes(day) || undefined} data-today={day === today || undefined}>
            <span>{['S', 'S', 'R', 'K', 'J', 'S', 'M'][i]}</span>
            <button type="button" disabled={day > today} onClick={() => { setCatalogDate(day); document.getElementById('catalog-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} title={`${shortDate(day)}${myDays.includes(day) ? ': sudah absen' : ': belum absen'}`} aria-label={`Lihat foto ${shortDate(day)}`}>{myDays.includes(day) ? <Check size={15} /> : <span className="day-dot" />}</button>
          </div>)}
        </div>
        <div className="streak-footer"><span>Rekor pribadi</span><strong>{stats.best} hari</strong></div>
        <button className="daily-play" disabled={daily.loading || account.loading || daily.saving || done || Boolean(daily.error)} onClick={() => { if (isSupabaseConfigured && !account.profile) { account.setShowAccount(true); return; } setMessage(''); setPlaying(true); }}>
          {done ? <Check size={17} /> : <Camera size={18} />}
          {daily.loading || account.loading ? 'Memuat progres…' : done ? 'Sudah absen hari ini' : isSupabaseConfigured && !account.user ? 'Masuk untuk absen' : 'Nyalakan streak'}
          {!done && <ArrowRight size={16} />}
        </button>
        <span className="daily-caption">{done ? 'Mantap! Sampai ketemu besok.' : 'Satu foto per hari · Berganti pukul 00.00 WIB'}</span>
        </>}
      </div>
    </section>

    {daily.error && <div className="daily-error" role="alert"><span>{daily.error}</span><button className="btn-ghost" onClick={() => void daily.refresh()}>Coba lagi</button></div>}

    <section className="weekly-section" aria-labelledby="weekly-title">
      <div className="weekly-heading">
        <div><h2 id="weekly-title">Panggung minggu ini <Trophy size={21} /></h2></div>
        <div className="week-switch"><button aria-label="Minggu sebelumnya" onClick={() => setOffset(n => n - 1)}><ChevronLeft size={17} /></button><span>{shortDate(start)} – {shortDate(end)} {end.slice(0, 4)}</span><button aria-label="Minggu berikutnya" disabled={offset >= 0} onClick={() => setOffset(n => Math.min(0, n + 1))}><ChevronRight size={17} /></button></div>
      </div>
      <div className="weekly-board">
        <div className="board-tabs" role="tablist" aria-label="Kategori event mingguan">
          <button id="streak-tab" role="tab" aria-selected={tab === 'streak'} aria-controls="weekly-panel" onClick={() => setTab('streak')}><Flame size={16} />Streak tertinggi</button>
          <button id="owners-tab" role="tab" aria-selected={tab === 'owners'} aria-controls="weekly-panel" onClick={() => setTab('owners')}><Trophy size={16} />Pemilik paling berjasa</button>
        </div>
        <div id="weekly-panel" role="tabpanel" aria-labelledby={tab === 'streak' ? 'streak-tab' : 'owners-tab'}>
          <div className="board-description"><p>{tab === 'streak' ? 'Streak beruntun terpanjang dalam satu minggu.' : 'Apresiasi untuk pemilik yang barangnya paling sering dipinjam minggu ini.'}</p><span className="week-badge">{offset === 0 ? 'Sedang berlangsung' : 'Event selesai'}</span></div>
          <div className="rank-header"><span>PERINGKAT / NAMA</span><span>{tab === 'streak' ? 'STREAK' : 'PEMINJAMAN'}</span></div>
          {daily.loading && tab === 'streak' ? <RankingsSkeleton /> : daily.error && tab === 'streak' ? <div className="board-empty">Peringkat belum tersedia. Sambungkan absen untuk melihat peserta.</div> : rows.length === 0 ? <div className="board-empty"><Trophy size={27} /><strong>{tab === 'streak' ? 'Panggungnya masih kosong' : 'Belum ada peminjaman minggu ini'}</strong><p>{tab === 'streak' ? 'Kirim foto absen dan jadi yang pertama di sini.' : 'Peringkat muncul otomatis dari riwayat pengambilan alat.'}</p></div> : rows.map((row, index) => {
            const rank = rows.findIndex(item => item.score === row.score) + 1;
            return <div className="rank-row" key={row.id}>
              <span className="rank-position" data-first={rank === 1 || undefined}>{rank === 1 ? <Trophy size={17} /> : String(rank).padStart(2, '0')}</span>
              <span className="rank-avatar">{row.name.slice(0, 2).toUpperCase()}</span>
              <span className="rank-name">{row.name}{tab === 'streak' && row.id === daily.player.id && <small>Kamu</small>}{tab === 'owners' && <span>{owners[index].items.size} barang dipinjam</span>}</span>
              <strong className="rank-score">{row.score}<span>{tab === 'streak' ? 'hari' : 'kali'}</span></strong>
            </div>;
          })}
          <div className="board-foot"><span>Senin–Minggu · WIB · Peringkat sama untuk skor seri</span><span>{tab === 'streak' ? `${streaks.length} peserta` : `${owners.length} pemilik`}</span></div>
        </div>
      </div>
    </section>

    <AttendanceCatalog entries={daily.completions} today={today} date={catalogDate} onDateChange={setCatalogDate} playerId={daily.player.id} loading={daily.loading} error={daily.error} />

    {playing && <dialog {...attendanceMotion.dialogProps} aria-labelledby="game-title" className="daily-dialog animated-modal attendance-dialog">
        <div className="game-title-row"><span className="eyebrow">ABSEN FOTO · {shortDate(today)}</span><button className="icon-btn" aria-label="Tutup absen foto" disabled={daily.saving} onClick={attendanceMotion.close}><X size={18} /></button></div>
        <h2 id="game-title">Halo, hadir hari ini!</h2>
        <form onSubmit={async event => {
          event.preventDefault(); setMessage('');
          try {
            if (await daily.complete(name, subdivision as Subdivision, photo, today)) {
              attendanceMotion.complete(); setPhoto(''); setCatalogDate(today);
              document.querySelector<HTMLButtonElement>('.daily-play')?.focus();
            }
          } catch (err) { setMessage(err instanceof Error ? err.message : 'Gagal menyimpan progres. Coba lagi.'); }
        }}>
          {account.profile ? <div className="attendance-profile"><strong>{account.profile.name}</strong><span>{SUBDIVISION_META[account.profile.subdivision].label}</span></div> : <><label className="game-name">Nama peserta<input required maxLength={40} value={name} onChange={event => setName(event.target.value)} placeholder="Tulis nama kamu" autoComplete="nickname" disabled={daily.saving} /></label>
          <label className="game-name">Subdivisi<select required value={subdivision} onChange={event => setSubdivision(event.target.value as Subdivision)} disabled={daily.saving}><option value="">Pilih subdivisi</option>{SUBDIVISIONS.map(sub => <option key={sub} value={sub}>{SUBDIVISION_META[sub].label}</option>)}</select></label></>}
          <fieldset disabled={daily.saving} className="attendance-camera"><CameraCapture label="Foto wajah hari ini" photoUrl={photo} onPhotoReady={setPhoto} onClear={() => setPhoto('')} preferredFacing="user" imageFormat="image/webp" /></fieldset>
          {message && <p className="game-message" role="alert">{message}</p>}
          <button className="daily-play game-submit" disabled={daily.saving}>{daily.saving ? 'Menyimpan…' : 'Kirim absen & tambah streak'}<ArrowRight size={16} /></button>
        </form>
      </dialog>
    }
  </div>;
}
