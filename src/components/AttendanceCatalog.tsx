import { DateTimePicker } from './DateTimePicker';
import { ProtectedPhoto } from './ProtectedPhoto';
import { loadPrivatePhoto } from '../lib/privatePhotos';
import { useModalMotion } from './useModalMotion';
import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Camera, ChevronLeft, ChevronRight, Download, LoaderCircle, X } from 'lucide-react';
import { DailyCompletion, dayKey, shiftDay } from '../utils/daily';
import { Subdivision } from '../types';
import { SUBDIVISIONS, SUBDIVISION_META } from '../utils/labels';
import { downloadAttendancePhoto } from '../utils/downloadPhoto';
import { CatalogSkeleton } from './Skeleton';

export function AttendanceCatalog({ entries, today, date, onDateChange, playerId, loading, error }: {
  entries: DailyCompletion[]; today: string; date: string; onDateChange: (date: string) => void;
  playerId: string; loading: boolean; error: string;
}) {
  const [subdivision, setSubdivision] = useState<Subdivision | 'ALL'>('ALL');
  const [onlyMe, setOnlyMe] = useState(false);
  const [selected, setSelected] = useState<DailyCompletion | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState('');
  const download = async (entry: DailyCompletion) => {
    if (downloading) return;
    setDownloading(`${entry.playerId}-${entry.day}`); setDownloadError('');
    try { await downloadAttendancePhoto(entry, loadPrivatePhoto); }
    catch (err) { setDownloadError(err instanceof Error ? err.message : 'Foto gagal diunduh. Coba lagi.'); }
    finally { setDownloading(null); }
  };
  const [failedPhotos, setFailedPhotos] = useState<Set<string>>(() => new Set());
  const markUnavailable = (url: string) => setFailedPhotos(previous => new Set(previous).add(url));
  const opener = useRef<HTMLElement | null>(null);
  const photos = entries.filter(entry => entry.day === date && (!onlyMe || entry.playerId === playerId));
  const filtered = photos.filter(entry => subdivision === 'ALL' || entry.subdivision === subdivision);
  const photoMotion = useModalMotion(() => { setSelected(null); opener.current?.focus(); }, { open: Boolean(selected) });
  const closePhoto = photoMotion.close;
  useEffect(() => { if (date > today) onDateChange(today); }, [today, date, onDateChange]);
  return <section className="attendance-catalog" aria-labelledby="catalog-title">
    <div className="weekly-heading"><div><h2 id="catalog-title">The face of DDD Pionir 27 <Camera size={21} /></h2></div>
      <div className="catalog-date"><button aria-label="Foto hari sebelumnya" onClick={() => onDateChange(shiftDay(date, -1))}><ChevronLeft size={18} /></button><div className="catalog-date-field"><DateTimePicker mode="date" label="Tanggal foto absen" value={date} max={today} onChange={value => { if (value && value <= dayKey()) onDateChange(value); }} /></div><button aria-label="Foto hari berikutnya" disabled={date >= today} onClick={() => onDateChange(shiftDay(date, 1))}><ChevronRight size={18} /></button></div>
    </div>
    <div className="catalog-filters" aria-label="Filter katalog subdivisi">
      {(['ALL', ...SUBDIVISIONS] as const).map(sub => <button key={sub} aria-pressed={subdivision === sub} onClick={() => setSubdivision(sub)}>{sub === 'ALL' ? 'Semua' : SUBDIVISION_META[sub].label}<span>{photos.filter(entry => sub === 'ALL' || entry.subdivision === sub).length}</span></button>)}
    </div>
    <div className="catalog-summary"><p>{filtered.length} foto · {new Date(`${date}T00:00:00Z`).toLocaleDateString('id-ID', { dateStyle: 'long', timeZone: 'UTC' })}</p><label><input type="checkbox" checked={onlyMe} onChange={event => setOnlyMe(event.target.checked)} />Foto saya</label></div>
    {downloadError && !selected && <p className="game-message" role="alert">{downloadError}</p>}
    {loading ? <CatalogSkeleton /> : error ? <div className="board-empty">Katalog belum bisa dimuat. Coba muat ulang absen.</div> : filtered.length ? <div className="attendance-grid">{filtered.map(entry => <article className="attendance-photo" key={`${entry.playerId}-${entry.day}`}><button type="button" className="attendance-photo-open" disabled={failedPhotos.has(entry.photoUrl)} onClick={event => { opener.current = event.currentTarget; setDownloadError(''); setSelected(entry); }}>
      {failedPhotos.has(entry.photoUrl) ? <div className="attendance-photo-unavailable"><Camera size={24} /><span>Foto tidak tersedia</span></div> : <ProtectedPhoto src={entry.photoUrl} alt={`Foto absen ${entry.name}, ${date}`} loading="lazy" onUnavailable={() => markUnavailable(entry.photoUrl)} />}<span><strong>{entry.name}</strong><small>{SUBDIVISION_META[entry.subdivision].label}{entry.playerId === playerId ? ' · Kamu' : ''}</small></span>
    </button>{!failedPhotos.has(entry.photoUrl) && <button type="button" className="photo-download-icon" aria-label={`Unduh foto ${entry.name}`} title="Simpan foto" disabled={downloading !== null} onClick={() => void download(entry)}>{downloading === `${entry.playerId}-${entry.day}` ? <LoaderCircle size={18} className="animate-spin" /> : <Download size={18} />}</button>}</article>)}</div> : <div className="catalog-empty"><Camera size={28} /><strong>Belum ada wajah di sini</strong><p>{onlyMe ? 'Kamu belum mengirim foto pada tanggal ini.' : 'Foto absen pada tanggal dan subdivisi ini akan tampil di sini.'}</p></div>}
    {selected && <dialog {...photoMotion.dialogProps} className="photo-dialog animated-modal" aria-labelledby="photo-title">
      <div className="photo-dialog-head"><div><h3 id="photo-title">{selected.name}</h3><p>{SUBDIVISION_META[selected.subdivision].label} · {selected.day} · WIB</p></div><div className="photo-dialog-actions"><button type="button" className="photo-save-button" disabled={downloading !== null || failedPhotos.has(selected.photoUrl)} onClick={() => void download(selected)}>{downloading === `${selected.playerId}-${selected.day}` ? <LoaderCircle size={16} className="animate-spin" /> : <Download size={16} />}<span>{downloading === `${selected.playerId}-${selected.day}` ? 'Menyimpan…' : 'Simpan foto'}</span></button><button className="icon-btn" aria-label="Tutup foto" onClick={closePhoto}><X size={20} /></button></div></div>{failedPhotos.has(selected.photoUrl) ? <div className="attendance-photo-unavailable"><Camera size={24} /><span>Foto tidak tersedia</span></div> : <ProtectedPhoto src={selected.photoUrl} alt={`Foto absen ${selected.name} pada ${selected.day}`} onUnavailable={() => markUnavailable(selected.photoUrl)} />}
      {downloadError && <p className="photo-download-error" role="alert">{downloadError}</p>}
    </dialog>}
  </section>;
}
