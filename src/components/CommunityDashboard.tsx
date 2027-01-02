import { useModalMotion } from './useModalMotion';
import { type ReactNode, lazy, Suspense, useEffect, useState } from 'react';
import { ArrowRight, Check, Flame, Camera, Images, X } from 'lucide-react';
import { useDailyStore } from '../store/useDailyStore';
import { useAccount } from '../store/AccountContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { HeroCarousel } from './HeroCarousel';
const CameraCapture = lazy(() => import('./CameraCapture').then(module => ({ default: module.CameraCapture })));
import { DeferredContent } from './DeferredContent';
import { AttendanceCatalog } from './AttendanceCatalog';
import { CatalogSkeleton, StreakSkeleton } from './Skeleton';
import { Subdivision } from '../types';
import { dayKey, shiftDay, streakStats, dailyPhotoCount, MAX_DAILY_PHOTOS, weekStart } from '../utils/daily';

interface CommunityDashboardProps {
  onSeeAllPhotos?: () => void;
  afterHero?: ReactNode;
  cameraRequest?: number;
  onCameraHandled?: () => void;
}

export function CommunityDashboard({ afterHero, onSeeAllPhotos, cameraRequest = 0, onCameraHandled }: CommunityDashboardProps = {}) {
  const daily = useDailyStore();
  const account = useAccount();
  const [today, setToday] = useState(dayKey);
  const [playing, setPlaying] = useState(false);
  const name = daily.player.name;
  const subdivision = daily.player.subdivision || '';
  const [photo, setPhoto] = useState('');
  const [message, setMessage] = useState('');
  const [limitOpen, setLimitOpen] = useState(false);
  const attendanceMotion = useModalMotion(() => setPlaying(false), { open: playing, blocked: daily.saving });
  const limitMotion = useModalMotion(() => setLimitOpen(false), { open: limitOpen });

  const myDays = daily.completions.filter(c => c.playerId === daily.player.id).map(c => c.day);
  const stats = streakStats(myDays, today);
  const todayPhotos = dailyPhotoCount(daily.completions, daily.player.id, today);
  const done = todayPhotos >= MAX_DAILY_PHOTOS;
  const streakActive = todayPhotos > 0;
  const weekDays = Array.from({ length: 7 }, (_, index) => shiftDay(weekStart(today), index));
  const weekDone = new Set(myDays);
  const dayLabels = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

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
    setPlaying(true);
  };

  useEffect(() => {
    if (!cameraRequest || daily.loading || account.loading) return;
    onCameraHandled?.();
    if (isSupabaseConfigured && !account.profile) { account.setShowAccount(true); return; }
    if (done) { setLimitOpen(true); return; }
    if (!daily.error) openCamera();
  }, [cameraRequest, daily.loading, account.loading, account.profile, done, daily.error, onCameraHandled]);

  return <div className="community-dashboard">
    <section className="hero-streak-layout" aria-label="Momen DDD dan streak harian">
      <section className="ddd-memories" aria-label="Galeri kenangan DDD">
        <HeroCarousel />
        <div className="memories-copy"><h2>DDD PIONIR Gadjah Mada 2027</h2></div>
      </section>
      <div className="streak-panel" data-active={streakActive || undefined}>
        {daily.loading || (account.loading && !account.profile) ? <StreakSkeleton /> : <>
          <div className="streak-row">
            <div className="streak-meta">
              <span className="streak-badge" aria-hidden="true">
                <Flame size={20} fill={streakActive ? 'currentColor' : 'none'} />
              </span>
              <span className="streak-heading">Streak kamu</span>
            </div>
            <div className="streak-right">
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
                        ? 'Tambah foto hari ini'
                        : 'Nyalakan streak'}
                {!done && <ArrowRight size={16} />}
              </button>
            </div>
          </div>
          <div className="week-track streak-week" aria-label="Absen minggu ini">
            {weekDays.map((day, index) => (
              <div className="week-day" key={day} data-done={weekDone.has(day) || undefined} data-today={day === today || undefined}>
                <span>{dayLabels[index]}</span>
                <span className="week-dot">{weekDone.has(day) && <Check size={14} />}</span>
              </div>
            ))}
          </div>
        </>}
      </div>
    </section>

    {afterHero}
    {daily.error && <div className="daily-error" role="alert"><span>{daily.error}</span><button className="btn-ghost" onClick={() => void daily.refresh()}>Coba lagi</button></div>}

    <section className="locket-section" aria-labelledby="face-title">
      <div className="weekly-heading">
        <h2 id="face-title">Face of DDD <Camera size={20} /></h2>
      </div>
      <DeferredContent placeholder={<CatalogSkeleton />}><AttendanceCatalog
        entries={daily.completions}
        date={today}
        playerId={daily.player.id}
        loading={daily.loading}
        error={daily.error}
      /></DeferredContent>
      {!daily.loading && !daily.error && daily.completions.length > 0 && onSeeAllPhotos && (
        <div className="see-all-wrap">
          <button type="button" className="see-all-photos" onClick={onSeeAllPhotos}>
            <Images size={16} />
            Lihat semua foto
          </button>
        </div>
      )}
    </section>

    {playing && <dialog {...attendanceMotion.dialogProps} aria-label="Kamera absen foto" className="daily-dialog animated-modal attendance-dialog attendance-dialog-minimal">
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
        <fieldset disabled={daily.saving} className="attendance-camera">
          <Suspense fallback={<span role="status">Memuat kamera…</span>}><CameraCapture
            label="Foto wajah"
            photoUrl={photo}
            onPhotoReady={setPhoto}
            onClear={() => setPhoto('')}
            preferredFacing="user"
            imageFormat="image/webp"
            aspectRatio="square"
            autoStart
            minimal
          /></Suspense>
        </fieldset>
        {message && <p className="game-message" role="alert">{message}</p>}
        <button className="daily-play game-submit" disabled={daily.saving || !photo}>{daily.saving ? 'Menyimpan…' : 'Kirim foto'}</button>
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
