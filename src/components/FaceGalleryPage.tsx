import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ArrowLeft, Camera, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useDailyStore } from '../store/useDailyStore';
import { ProtectedPhoto } from './ProtectedPhoto';
import { useModalMotion } from './useModalMotion';
import { CatalogSkeleton } from './Skeleton';
import { SUBDIVISION_META } from '../utils/labels';
import { DailyCompletion } from '../utils/daily';

const dayLabel = (day: string) =>
  new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${day}T00:00:00Z`));

interface FaceGalleryPageProps {
  onBack: () => void;
}

export function FaceGalleryPage({ onBack }: FaceGalleryPageProps) {
  const daily = useDailyStore();
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [failedPhotos, setFailedPhotos] = useState<Set<string>>(() => new Set());
  const opener = useRef<HTMLElement | null>(null);

  const photos = useMemo(
    () => [...daily.completions].sort((a, b) => b.day.localeCompare(a.day) || a.name.localeCompare(b.name, 'id')),
    [daily.completions],
  );

  const groups = useMemo(() => {
    const map = new Map<string, DailyCompletion[]>();
    for (const entry of photos) {
      const list = map.get(entry.day) ?? [];
      list.push(entry);
      map.set(entry.day, list);
    }
    return [...map.entries()];
  }, [photos]);

  const indexOf = (entry: DailyCompletion) => photos.indexOf(entry);
  const selected = selectedIndex !== null && photos[selectedIndex] ? photos[selectedIndex] : null;

  const markUnavailable = (url: string) => setFailedPhotos(previous => new Set(previous).add(url));

  const go = (step: number) => {
    if (photos.length <= 1 || selectedIndex === null) return;
    setSelectedIndex((selectedIndex + step + photos.length) % photos.length);
  };

  const photoMotion = useModalMotion(
    () => {
      setSelectedIndex(null);
      opener.current?.focus();
    },
    { open: Boolean(selected) },
  );

  const handleKeyDown = (e: KeyboardEvent<HTMLDialogElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(-1);
    }
  };

  return (
    <div className="face-gallery-page">
      <div className="face-gallery-bar">
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          <ArrowLeft className="w-3.5 h-3.5" />
          Beranda
        </button>
        <span className="face-gallery-count">{photos.length} foto</span>
      </div>

      <div className="weekly-heading">
        <h2>
          Face of DDD <Camera size={20} />
        </h2>
      </div>

      {daily.loading ? (
        <CatalogSkeleton />
      ) : daily.error ? (
        <div className="locket-empty">Foto belum bisa dimuat.</div>
      ) : photos.length === 0 ? (
        <div className="locket-empty">
          <Camera size={24} />
          <strong>Belum ada foto</strong>
        </div>
      ) : (
        groups.map(([day, entries]) => (
          <section key={day} className="face-gallery-group" aria-label={`Foto ${dayLabel(day)}`}>
            <h3 className="face-gallery-date">
              {dayLabel(day)}
              <small>{entries.length} foto</small>
            </h3>
            <div className="face-gallery-grid">
              {entries.map(entry => {
                const unavailable = failedPhotos.has(entry.photoUrl);
                return (
                  <button
                    key={`${entry.playerId}-${entry.day}`}
                    type="button"
                    className="face-gallery-card"
                    disabled={unavailable}
                    onClick={event => {
                      if (unavailable) return;
                      opener.current = event.currentTarget;
                      setSelectedIndex(indexOf(entry));
                    }}
                    aria-label={`Perbesar foto ${entry.name}`}
                  >
                    {unavailable ? (
                      <div className="locket-unavailable">
                        <Camera size={24} />
                        <span>Foto tidak tersedia</span>
                      </div>
                    ) : (
                      <ProtectedPhoto
                        src={entry.photoUrl}
                        alt={`Foto ${entry.name}`}
                        loading="lazy"
                        draggable={false}
                        onUnavailable={() => markUnavailable(entry.photoUrl)}
                      />
                    )}
                    <span className="locket-shade" aria-hidden="true" />
                    <span className="locket-caption">
                      <strong>{entry.name}</strong>
                      <small>{SUBDIVISION_META[entry.subdivision].label}</small>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))
      )}

      {selected && (
        <dialog
          {...photoMotion.dialogProps}
          onKeyDown={handleKeyDown}
          className="locket-lightbox animated-modal"
          aria-label={`Foto ${selected.name}`}
        >
          <div className="locket-lightbox-card">
            {failedPhotos.has(selected.photoUrl) ? (
              <div className="locket-unavailable">
                <Camera size={32} />
                <span>Foto tidak tersedia</span>
              </div>
            ) : (
              <ProtectedPhoto
                src={selected.photoUrl}
                alt={`Foto ${selected.name}`}
                onUnavailable={() => markUnavailable(selected.photoUrl)}
              />
            )}
            <span className="locket-shade" aria-hidden="true" />
            <span className="locket-caption locket-caption-lg">
              <strong>{selected.name}</strong>
              <small>
                {SUBDIVISION_META[selected.subdivision].label} · {dayLabel(selected.day)}
              </small>
            </span>
            <button
              type="button"
              className="locket-lightbox-close"
              aria-label="Tutup foto"
              onClick={photoMotion.close}
            >
              <X size={20} />
            </button>
          </div>
          {photos.length > 1 && (
            <>
              <button
                type="button"
                className="photo-lightbox-nav is-prev"
                aria-label="Foto sebelumnya"
                onClick={() => go(-1)}
              >
                <ChevronLeft size={22} />
              </button>
              <button
                type="button"
                className="photo-lightbox-nav is-next"
                aria-label="Foto berikutnya"
                onClick={() => go(1)}
              >
                <ChevronRight size={22} />
              </button>
            </>
          )}
        </dialog>
      )}
    </div>
  );
}
