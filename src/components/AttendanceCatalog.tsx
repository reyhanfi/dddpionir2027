import { ProtectedPhoto } from './ProtectedPhoto';
import { useModalMotion } from './useModalMotion';
import React, { useEffect, useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { DailyCompletion, completionKey } from '../utils/daily';
import { SUBDIVISION_META } from '../utils/labels';
import { CatalogSkeleton } from './Skeleton';
import { prefetchPrivatePhoto } from '../lib/privatePhotos';

const SWIPE_THRESHOLD = 48;

export function AttendanceCatalog({ entries, date, playerId, loading, error }: {
  entries: DailyCompletion[];
  date: string;
  playerId: string;
  loading: boolean;
  error: string;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [failedPhotos, setFailedPhotos] = useState<Set<string>>(() => new Set());

  const dragRef = useRef<{ id: number; startX: number; startY: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const opener = useRef<HTMLElement | null>(null);

  const filtered = entries.filter(entry => entry.day === date);
  const total = filtered.length;
  const safeIndex = total ? Math.min(activeIndex, total - 1) : 0;
  const selected = selectedIndex !== null && filtered[selectedIndex] ? filtered[selectedIndex] : null;

  useEffect(() => {
    setActiveIndex(0);
    setSelectedIndex(null);
    setDragX(0);
    setDragging(false);
  }, [date]);

  useEffect(() => {
    if (activeIndex >= total && total > 0) setActiveIndex(total - 1);
  }, [activeIndex, total]);

  useEffect(() => {
    if (total <= 1) return;
    for (const step of [-1, 1]) {
      const entry = filtered[(safeIndex + step + total) % total];
      if (entry) prefetchPrivatePhoto(entry.photoUrl);
    }
  }, [safeIndex, total, date, entries]);

  const markUnavailable = (url: string) => setFailedPhotos(previous => new Set(previous).add(url));

  const go = (step: number) => {
    if (total <= 1) return;
    setActiveIndex(prev => (prev + step + total) % total);
    setDragX(0);
  };

  const goModal = (step: number) => {
    if (total <= 1 || selectedIndex === null) return;
    const next = (selectedIndex + step + total) % total;
    setSelectedIndex(next);
    setActiveIndex(next);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (total <= 1 || e.button !== 0) return;
    dragRef.current = { id: e.pointerId, startX: e.clientX, startY: e.clientY, moved: false };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
      d.moved = true;
      setDragging(true);
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    }
    setDragX(dx);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = dragRef.current;
    if (!d || d.id !== e.pointerId) return;
    dragRef.current = null;
    if (d.moved) {
      const dx = e.clientX - d.startX;
      suppressClick.current = true;
      window.setTimeout(() => { suppressClick.current = false; }, 80);
      if (!cancelled && Math.abs(dx) >= SWIPE_THRESHOLD) {
        go(dx < 0 ? 1 : -1);
      }
    }
    setDragging(false);
    setDragX(0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  };

  const handleModalKeyDown = (e: React.KeyboardEvent<HTMLDialogElement>) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); goModal(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); goModal(-1); }
  };

  const getRelativeOffset = (index: number) => {
    let diff = index - safeIndex;
    if (total > 2) {
      if (diff > total / 2) diff -= total;
      if (diff < -total / 2) diff += total;
    }
    return diff;
  };

  const photoMotion = useModalMotion(() => { setSelectedIndex(null); opener.current?.focus(); }, { open: Boolean(selected) });
  const closePhoto = photoMotion.close;

  return <div className="locket-open">
    {loading ? (
      <CatalogSkeleton />
    ) : error ? (
      <div className="locket-empty">Foto belum bisa dimuat.</div>
    ) : total ? (
      <div className="locket-stage" onKeyDown={handleKeyDown}>
        <div
          className="locket-deck"
          role="region"
          aria-roledescription="carousel"
          aria-label="Foto Face of DDD"
          tabIndex={0}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={e => finishDrag(e, false)}
          onPointerCancel={e => finishDrag(e, true)}
        >
          {filtered.map((entry, index) => {
            const offset = getRelativeOffset(index);
            const isActive = offset === 0;
            const visible = Math.abs(offset) <= 2;
            if (!visible) return null;

            const isUnavailable = failedPhotos.has(entry.photoUrl);
            const dragTilt = isActive && dragging ? dragX * 0.03 : 0;
            const translateX = isActive ? `${dragX}px` : `${offset * 24}px`;
            const rotate = isActive ? `${dragTilt}deg` : `${offset * 3.5}deg`;
            const scale = isActive ? 1 : Math.max(0.86, 1 - Math.abs(offset) * 0.065);
            const opacity = isActive ? 1 : Math.abs(offset) === 1 ? 0.65 : 0.28;
            const zIndex = 10 - Math.abs(offset);

            return (
              <article
                key={completionKey(entry)}
                className={`locket-card${isActive ? ' is-active' : ''}${dragging && isActive ? ' is-dragging' : ''}`}
                aria-hidden={!isActive}
                style={{
                  zIndex,
                  opacity,
                  transform: `translate3d(${translateX}, ${Math.abs(offset) * 6}px, 0) scale(${scale}) rotate(${rotate})`,
                }}
              >
                <button
                  type="button"
                  className="locket-card-media"
                  tabIndex={isActive ? 0 : -1}
                  disabled={!isActive || isUnavailable}
                  onClick={event => {
                    if (!isActive || suppressClick.current || isUnavailable) return;
                    opener.current = event.currentTarget;
                    setSelectedIndex(index);
                  }}
                  aria-label={`Perbesar foto ${entry.name}, ${SUBDIVISION_META[entry.subdivision].label}${entry.playerId === playerId ? ' · Kamu' : ''}`}
                >
                  {isUnavailable ? (
                    <div className="locket-unavailable">
                      <Camera size={28} />
                      <span>Foto tidak tersedia</span>
                    </div>
                  ) : (
                    <ProtectedPhoto
                      src={entry.photoUrl}
                      alt={`Foto ${entry.name}`}
                      loading={Math.abs(offset) <= 1 ? 'eager' : 'lazy'}
                      draggable={false}
                      onUnavailable={() => markUnavailable(entry.photoUrl)}
                    />
                  )}
                  <span className="locket-shade" aria-hidden="true" />
                  <span className="locket-caption">
                    <strong>{entry.name}</strong>
                    <small>{SUBDIVISION_META[entry.subdivision].label}{entry.playerId === playerId ? ' · Kamu' : ''}</small>
                  </span>
                </button>
              </article>
            );
          })}
        </div>

        {total > 1 && (
          <div className="locket-controls">
            <button
              type="button"
              className="locket-nav-btn"
              onClick={() => go(-1)}
              aria-label="Foto sebelumnya"
            >
              <ChevronLeft size={19} />
            </button>

            {total <= 8 ? (
              <div className="locket-dots" role="tablist" aria-label="Pilih foto">
                {filtered.map((entry, index) => (
                  <button
                    key={`${completionKey(entry)}-dot`}
                    type="button"
                    role="tab"
                    aria-selected={index === safeIndex}
                    aria-label={`Foto ${entry.name}`}
                    className={`locket-dot${index === safeIndex ? ' is-active' : ''}`}
                    onClick={() => setActiveIndex(index)}
                  />
                ))}
              </div>
            ) : (
              <span className="locket-count" aria-live="polite">
                {safeIndex + 1} / {total}
              </span>
            )}

            <button
              type="button"
              className="locket-nav-btn"
              onClick={() => go(1)}
              aria-label="Foto berikutnya"
            >
              <ChevronRight size={19} />
            </button>
          </div>
        )}
      </div>
    ) : (
      <div className="locket-empty">
        <Camera size={24} />
        <strong>Belum ada foto hari ini</strong>
      </div>
    )}

    {selected && (
      <dialog {...photoMotion.dialogProps} onKeyDown={handleModalKeyDown} className="locket-lightbox animated-modal" aria-label={`Foto ${selected.name}`}>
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
            <small>{SUBDIVISION_META[selected.subdivision].label}{selected.playerId === playerId ? ' · Kamu' : ''}</small>
          </span>
          <button
            type="button"
            className="locket-lightbox-close"
            aria-label="Tutup foto"
            onClick={closePhoto}
          >
            <X size={20} />
          </button>
        </div>
        {total > 1 && (
          <>
            <button type="button" className="photo-lightbox-nav is-prev" aria-label="Foto sebelumnya" onClick={() => goModal(-1)}><ChevronLeft size={22} /></button>
            <button type="button" className="photo-lightbox-nav is-next" aria-label="Foto berikutnya" onClick={() => goModal(1)}><ChevronRight size={22} /></button>
          </>
        )}
      </dialog>
    )}
  </div>;
}
