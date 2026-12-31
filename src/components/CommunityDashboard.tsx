import { useModalMotion } from './useModalMotion';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Flame, Camera, Images, X } from 'lucide-react';
import { useDailyStore } from '../store/useDailyStore';
import { useAccount } from '../store/AccountContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { HeroCarousel } from './HeroCarousel';
import { AttendanceCatalog } from './AttendanceCatalog';
import { StreakSkeleton } from './Skeleton';
import { SUBDIVISIONS, SUBDIVISION_META } from '../utils/labels';
import { Subdivision } from '../types';
import { dayKey, streakStats, dailyPhotoCount, MAX_DAILY_PHOTOS } from '../utils/daily';
import { compressImageFile } from '../utils/imageCompress';

interface CommunityDashboardProps {
  onSeeAllPhotos?: () => void;
}

export function CommunityDashboard({ onSeeAllPhotos }: CommunityDashboardProps = {}) {
  const daily = useDailyStore();
  const account = useAccount();
  const [today, setToday] = useState(dayKey);
  const [playing, setPlaying] = useState(false);
  const [name, setName] = useState(daily.player.name);
  const [subdivision, setSubdivision] = useState<Subdivision | ''>(daily.player.subdivision || '');
  const [photo, setPhoto] = useState('');
  const [message, setMessage] = useState('');
  const [limitOpen, setLimitOpen] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const attendanceMotion = useModalMotion(() => setPlaying(false), { open: playing, blocked: daily.saving });
  const limitMotion = useModalMotion(() => setLimitOpen(false), { open: limitOpen });

  const myDays = daily.completions.filter(c => c.playerId === daily.player.id).map(c => c.day);
  const stats = streakStats(myDays, today);
  const todayPhotos = dailyPhotoCount(daily.completions, daily.player.id, today);
  const done = todayPhotos >= MAX_DAILY_PHOTOS;
  const streakActive = todayPhotos > 0;

  useEffect(() => {
    const timer = window.setInterval(() => setToday(dayKey()), 15000);
    const onVisible = () => setToday(dayKey());
    document.addEventListener('visibilitychange', onVisible);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, []);
  useEffect(() => { setPhoto(''); setMessage(''); setPlaying(false); }, [today]);

  const openCamera = () => {
    setMessage('');
    setPhoto('');
    cameraInputRef.current?.click();
  };

  const handleCameraFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 25 * 1024 * 1024) {
      setMessage('Pilih gambar berukuran maksimal 25 MB.');
      setPlaying(true);
      return;
    }
    try {
      const compressed = await compressImageFile(file, 960, 0.72, 'image/webp', true);
      setPhoto(compressed);
      setMessage('');
      setPlaying(true);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Gagal memproses file gambar.');
      setPlaying(true);
    }
  };

  return <div className="community-dashboard">
    <input ref={cameraInputRef} type="file" accept="image/*" capture="user" className="hidden" onChange={handleCameraFile} />
    <section className="hero-streak-layout" aria-label="Momen DDD dan streak harian">
      <section className="ddd-memories" aria-label="Galeri kenangan DDD">
        <HeroCarousel />
        <div className="memories-copy"><h2>DDD PIONIR Gadjah Mada 2027</h2></div>
      </section>
      <div className="streak-panel">
        {daily.loading || (account.loading && !account.profile) ? <StreakSkeleton /> : <>
          <div className="streak-heading"><Flame size={20} fill={streakActive ? 'currentColor' : '#fff'} /><span>Streak kamu</span></div>
          <div className="streak-row">
          <div className="streak-number">{stats.current}<span>hari</span></div>
          <button
            className="daily-play"
            data-done={done || undefined}
            disabled={daily.loading || account.loading || daily.saving || Boolean(daily.error)}
            onClick={() => {
              if (isSupabaseConfigured && !account.profile) { account.setShowAccount(true); return; }
              if (done) { setLimitOpen(true); return; }
              openCamera();
            }}
          >
            {done ? <Check size={17} /> : <Camera size={18} />}
            {daily.loading || account.loading
              ? 'Memuat…'
              : isSupabaseConfigured && !account.user
                ? 'Masuk untuk absen'
                : done
                  ? 'Limit tercapai'
                  : streakActive
                    ? 'Ambil foto'
                    : 'Nyalakan streak'}
            {!done && <ArrowRight size={16} />}
          </button>
          </div>
        </>}
      </div>
    </section>

    {daily.error && <div className="daily-error" role="alert"><span>{daily.error}</span><button className="btn-ghost" onClick={() => void daily.refresh()}>Coba lagi</button></div>}

    <section className="locket-section" aria-labelledby="face-title">
      <div className="weekly-heading">
        <h2 id="face-title">Face of DDD <Camera size={20} /></h2>
      </div>
      <AttendanceCatalog
        entries={daily.completions}
        date={today}
        playerId={daily.player.id}
        loading={daily.loading}
        error={daily.error}
      />
      {!daily.loading && !daily.error && daily.completions.length > 0 && onSeeAllPhotos && (
        <div className="see-all-wrap">
          <button type="button" className="see-all-photos" onClick={onSeeAllPhotos}>
            <Images size={16} />
            See all photo
          </button>
        </div>
      )}
    </section>

    {playing && <dialog {...attendanceMotion.dialogProps} aria-labelledby="game-title" className="daily-dialog animated-modal attendance-dialog">
      <div className="game-title-row"><span className="eyebrow">ABSEN FOTO</span><button className="icon-btn" aria-label="Tutup absen foto" disabled={daily.saving} onClick={attendanceMotion.close}><X size={18} /></button></div>
      <h2 id="game-title">Absen hari ini</h2>
      <form onSubmit={async event => {
        event.preventDefault(); setMessage('');
        try {
          if (await daily.complete(name, subdivision as Subdivision, photo, today)) {
            attendanceMotion.complete(); setPhoto('');
            document.querySelector<HTMLButtonElement>('.daily-play')?.focus();
          }
        } catch (err) {
          const nextMessage = err instanceof Error ? err.message : 'Gagal menyimpan progres. Coba lagi.';
          if (/batas \d+ foto absen/i.test(nextMessage)) {
            attendanceMotion.complete();
            setPhoto('');
            setLimitOpen(true);
          } else {
            setMessage(nextMessage);
          }
        }
      }}>
        {account.profile ? (
          <div className="attendance-profile">
            <strong>{account.profile.name}</strong>
            <span>{SUBDIVISION_META[account.profile.subdivision].label}</span>
          </div>
        ) : (
          <>
            <label className="game-name">Nama peserta<input required maxLength={40} value={name} onChange={event => setName(event.target.value)} placeholder="Tulis nama kamu" autoComplete="nickname" disabled={daily.saving} /></label>
            <label className="game-name">Subdivisi<select required value={subdivision} onChange={event => setSubdivision(event.target.value as Subdivision)} disabled={daily.saving}><option value="">Pilih subdivisi</option>{SUBDIVISIONS.map(sub => <option key={sub} value={sub}>{SUBDIVISION_META[sub].label}</option>)}</select></label>
          </>
        )}
        <fieldset disabled={daily.saving} className="attendance-camera">
          {photo ? (
            <div className="attendance-preview">
              <img src={photo} alt="Preview foto absen" />
              <button type="button" className="btn btn-secondary attendance-retake" onClick={openCamera}>
                <Camera size={15} />
                Ambil ulang
              </button>
            </div>
          ) : (
            <button type="button" className="daily-play attendance-open-camera" onClick={openCamera}>
              <Camera size={18} />
              Buka kamera
            </button>
          )}
        </fieldset>
        {message && <p className="game-message" role="alert">{message}</p>}
        <button className="daily-play game-submit" disabled={daily.saving || !photo}>{daily.saving ? 'Menyimpan…' : 'Kirim foto'}<ArrowRight size={16} /></button>
      </form>
    </dialog>}

    {limitOpen && <dialog {...limitMotion.dialogProps} aria-labelledby="daily-limit-title" className="daily-dialog animated-modal">
      <div className="game-title-row"><span className="eyebrow">BATAS HARIAN</span><button className="icon-btn" aria-label="Tutup pemberitahuan" onClick={limitMotion.close}><X size={18} /></button></div>
      <h2 id="daily-limit-title">Batas unggah harian</h2>
      <p>Kamu sudah mencapai batas unggah foto hari ini. Coba lagi besok ya.</p>
      <button type="button" className="daily-play" onClick={limitMotion.close}>Oke</button>
    </dialog>}
  </div>;
}
