import React, { useRef, useState, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { HeroScene } from './HeroScene';

/* Semua gambar di folder ini otomatis jadi slide setelah tampilan awal. Urut sesuai nama file (01.jpg, 02.jpg, ...). */
const photoModules = import.meta.glob('../assets/hero/*.{jpg,jpeg,png,webp,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const PHOTOS = Object.keys(photoModules)
  .sort((a, b) => a.localeCompare(b))
  .map((key) => photoModules[key]);

interface HeroCarouselProps {
  onActivate: () => void;
  children: ReactNode;
}

export const HeroCarousel: React.FC<HeroCarouselProps> = ({ onActivate, children }) => {
  const [index, setIndex] = useState(0);
  const [dragX, setDragX] = useState<number | null>(null);
  const drag = useRef<{
    id: number;
    startX: number;
    startY: number;
    active: boolean;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);

  const total = PHOTOS.length + 1;
  const hasPhotos = PHOTOS.length > 0;

  const go = (step: number) => {
    if (!hasPhotos) return;
    setIndex((prev) => (prev + step + total) % total);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!hasPhotos || e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    drag.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      active: true,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setDragX(dx);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.moved) {
      const dx = e.clientX - d.startX;
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 60);
      if (!cancelled) {
        if (dx < -48) go(1);
        else if (dx > 48) go(-1);
      }
    }
    setDragX(null);
  };

  const handleClick = () => {
    if (suppressClick.current) return;
    onActivate();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onActivate();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(-1);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishDrag(e, false)}
      onPointerCancel={(e) => finishDrag(e, true)}
      aria-label="Buka akses organizer"
      className="hero-stage relative flex-1 p-5 lg:p-8 flex items-start justify-between gap-3 cursor-pointer select-none overflow-hidden"
    >
      <div
        className="hero-track"
        data-drag={dragX !== null || undefined}
        style={{
          transform: `translateX(calc(${-index * 100}% + ${dragX ?? 0}px))`,
        }}
      >
        {/* Slide 0: tampilan awal — latar hijau + ilustrasi malam */}
        <div className="hero-slide" aria-hidden={index !== 0}>
          <HeroScene />
        </div>

        {PHOTOS.map((src, i) => (
          <div key={src} className="hero-slide" aria-hidden={index !== i + 1}>
            <img src={src} alt="" draggable={false} loading={i === 0 ? 'eager' : 'lazy'} />
            <span className="hero-slide-shade" />
          </div>
        ))}
      </div>

      {children}

      {hasPhotos && (
        <button
          type="button"
          className="hero-next"
          onClick={(e) => {
            e.stopPropagation();
            go(1);
          }}
          aria-label="Foto berikutnya"
          title="Geser ke foto berikutnya"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      )}
    </div>
  );
};
