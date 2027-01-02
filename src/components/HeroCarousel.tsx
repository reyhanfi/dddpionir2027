import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { heroImages } from '../assets/hero-images.generated';

/* Semua gambar di folder ini otomatis jadi slide. Urut sesuai nama file (foto 1, foto 2, ...). */
const photoModules = import.meta.glob('../assets/hero/*.{jpg,jpeg,png,webp,avif}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const PHOTOS = Object.keys(photoModules)
  .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
  .map((key) => {
    const name = key.split('/').pop()!;
    const optimized = heroImages[name as keyof typeof heroImages];
    return {
      id: key,
      src: optimized?.variants.find(variant => variant.width >= 960)?.url || optimized?.variants[optimized.variants.length - 1]?.url || photoModules[key],
      srcSet: optimized?.variants.map(variant => `${variant.url} ${variant.width}w`).join(', '),
      width: optimized?.width,
      height: optimized?.height,
    };
  });

const PHOTO_SIZES = '(max-width: 767px) calc(100vw - 36px), (max-width: 1023px) 60vw, 700px';

interface HeroCarouselProps {
  onActivate?: () => void;
  children?: ReactNode;
}

export const HeroCarousel: React.FC<HeroCarouselProps> = ({ onActivate, children }) => {
  const total = PHOTOS.length;
  /* Salinan foto terakhir di kiri & foto pertama di kanan supaya putarannya mulus ke arah yang sama. */
  const slides = total ? [PHOTOS[total - 1], ...PHOTOS, PHOTOS[0]] : [];
  const [pos, setPos] = useState(1);
  const [instant, setInstant] = useState(false);
  const [requested, setRequested] = useState(() => new Set([1]));
  const [dragX, setDragX] = useState<number | null>(null);
  const drag = useRef<{
    id: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const suppressClick = useRef(false);

  useEffect(() => {
    if (!instant) return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setInstant(false));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [instant]);

  const go = (step: number) => {
    if (!total) return;
    const next = Math.max(0, Math.min(total + 1, pos + step));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const wrapped = ((pos - 1 + step + total) % total) + 1;
      setRequested(previous => new Set([...previous, wrapped]));
      setPos(wrapped);
      return;
    }
    setRequested(previous => new Set([...previous, next]));
    setPos(next);
  };

  const handleTransitionEnd = (e: React.TransitionEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || e.propertyName !== 'transform') return;
    if (pos === total + 1) {
      setInstant(true);
      setRequested(previous => new Set([...previous, 1]));
      setPos(1);
    } else if (pos === 0) {
      setInstant(true);
      setRequested(previous => new Set([...previous, total]));
      setPos(total);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!total || e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    setRequested(previous => new Set([...previous, Math.max(0, pos - 1), Math.min(total + 1, pos + 1)]));
    drag.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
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
    onActivate?.();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onActivate?.();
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
      role={onActivate ? 'button' : 'region'}
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishDrag(e, false)}
      onPointerCancel={(e) => finishDrag(e, true)}
      aria-label="Foto dokumentasi DDD"
      className="hero-stage relative flex-1 p-5 lg:p-8 flex items-start justify-between gap-3 cursor-pointer select-none overflow-hidden"
    >
      <div
        className="hero-track"
        data-drag={instant || dragX !== null || undefined}
        style={{
          transform: `translateX(calc(${-pos * 100}% + ${dragX ?? 0}px))`,
        }}
        onTransitionEnd={handleTransitionEnd}
      >
        {slides.map((photo, i) => (
          <div
            key={`${photo.id}-${i}`}
            className="hero-slide"
            aria-hidden={i !== pos}
          >
            {requested.has(i) && <img src={photo.src} srcSet={photo.srcSet} sizes={PHOTO_SIZES} width={photo.width} height={photo.height} alt="" draggable={false} loading={i === 1 || i === pos ? 'eager' : 'lazy'} fetchPriority={i === 1 ? 'high' : 'low'} decoding="async" />}
            <span className="hero-slide-shade" />
          </div>
        ))}
      </div>

      {children}

      {total > 0 && (
        <button
          type="button"
          className="hero-next hero-previous"
          onClick={(e) => { e.stopPropagation(); go(-1); }}
          aria-label="Foto sebelumnya"
          title="Geser ke foto sebelumnya"
        ><ChevronLeft className="w-5 h-5" /></button>
      )}
      {total > 0 && (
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
