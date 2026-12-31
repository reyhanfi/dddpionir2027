import { DateTimePicker } from './DateTimePicker';
import { ConfirmDialog } from './ConfirmDialog';
import { useModalMotion } from './useModalMotion';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Search,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { Equipment, EquipmentBooking, EquipmentLoan } from '../types';
import { formatDateTimeId } from '../utils/labels';
import { EquipmentCategoryIcon } from './DomainIcons';
import { Select } from './Select';
import { equipmentOwnerOptions, filterEquipment } from '../utils/equipmentSearch';

interface EquipmentBookingPageProps {
  store: AppStore;
  preselectEquipmentId?: string;
  onBack: () => void;
}

const DAYS_IN_VIEW = 7;

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function parseDateSafe(str: string): Date {
  return new Date(str.includes('T') ? str : `${str}T00:00:00`);
}

function toDateTimeLocal(date: Date, hours: number, minutes = 0): string {
  const d = new Date(date);
  d.setHours(hours, minutes, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function formatDayShort(date: Date): string {
  return date.toLocaleDateString('id-ID', { weekday: 'short' }).replace('.', '');
}

function formatRangeLabel(start: Date, endInclusive: Date): string {
  const sameMonth = start.getMonth() === endInclusive.getMonth();
  if (sameMonth) {
    return `${start.getDate()} – ${endInclusive.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })}`;
  }
  return `${start.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
  })} – ${endInclusive.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })}`;
}

function formatTimeOnly(str: string): string {
  const d = parseDateSafe(str);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

interface TimelineBar {
  id: string;
  type: 'BOOKING' | 'LOAN';
  label: string;
  subLabel: string;
  leftPct: number;
  widthPct: number;
  lane: number;
  booking?: EquipmentBooking;
  loan?: EquipmentLoan;
}

const BAR_TONES = ['tl-bar-0', 'tl-bar-1', 'tl-bar-2', 'tl-bar-3'];

export const EquipmentBookingPage: React.FC<EquipmentBookingPageProps> = ({
  store,
  preselectEquipmentId,
  onBack,
}) => {
  const calendarContainer = useRef<HTMLDivElement>(null);
  const [daysInView, setDaysInView] = useState(DAYS_IN_VIEW);
  useEffect(() => {
    const container = calendarContainer.current;
    if (!container) return;
    const measure = () => {
      const equipmentWidth = window.matchMedia('(min-width: 640px)').matches ? 176 : 144;
      const availableWidth = container.clientWidth - equipmentWidth - 2;
      setDaysInView(Math.max(1, Math.min(DAYS_IN_VIEW, Math.floor(availableWidth / 64))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);
  const dayColumns = { gridTemplateColumns: `repeat(${daysInView}, minmax(0, 1fr))` };
  const today = useMemo(() => startOfDay(new Date()), []);
  const [windowStart, setWindowStart] = useState<Date>(today);
  const [equipmentQuery, setEquipmentQuery] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('ALL');
  const appliedPreselection = useRef<string | null>(null);
  useEffect(() => {
    if (!preselectEquipmentId || appliedPreselection.current === preselectEquipmentId) return;
    const item = store.equipment.find(eq => eq.id === preselectEquipmentId);
    if (item) { setEquipmentQuery(item.name); appliedPreselection.current = item.id; }
  }, [preselectEquipmentId, store.equipment]);
  const [bookingModalSeed, setBookingModalSeed] = useState<{
    equipmentId?: string;
    date?: Date;
  } | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<EquipmentBooking | null>(null);

  const days = useMemo(
    () => Array.from({ length: daysInView }, (_, i) => addDays(windowStart, i)),
    [windowStart, daysInView]
  );

  const windowStartMs = windowStart.getTime();
  const windowEndMs = addDays(windowStart, daysInView).getTime();
  const windowDurationMs = windowEndMs - windowStartMs;

  const ownerOptions = useMemo(() => equipmentOwnerOptions(store.equipment), [store.equipment]);
  const visibleEquipment = useMemo(() => filterEquipment(store.equipment, equipmentQuery, ownerFilter), [store.equipment, equipmentQuery, ownerFilter]);
  const visibleEquipmentIds = useMemo(() => new Set(visibleEquipment.map(eq => eq.id)), [visibleEquipment]);
  const resetFilters = () => { setEquipmentQuery(''); setOwnerFilter('ALL'); };

  // Compute timeline bars & vertical lane stacking per equipment
  const barsByEquipment = useMemo(() => {
    const map = new Map<string, { bars: TimelineBar[]; laneCount: number }>();

    for (const eq of visibleEquipment) {
      const rawEvents: {
        id: string;
        type: 'BOOKING' | 'LOAN';
        startMs: number;
        endMs: number;
        label: string;
        subLabel: string;
        booking?: EquipmentBooking;
        loan?: EquipmentLoan;
      }[] = [];

      // Bookings for this equipment overlapping the visible date window
      for (const bk of store.bookings) {
        if (bk.equipmentId !== eq.id) continue;
        const s = parseDateSafe(bk.startAt).getTime();
        const e = parseDateSafe(bk.endAt).getTime();
        if (Number.isNaN(s) || Number.isNaN(e)) continue;
        if (e <= windowStartMs || s >= windowEndMs) continue;
        rawEvents.push({
          id: bk.id,
          type: 'BOOKING',
          startMs: s,
          endMs: Math.max(e, s + 60 * 60 * 1000),
          label: bk.bookerName,
          subLabel: bk.purpose,
          booking: bk,
        });
      }

      // Active loans shown as amber bars so nobody double-books gear currently out
      for (const ln of store.loans) {
        if (ln.equipmentId !== eq.id || ln.status !== 'BORROWED') continue;
        const s = parseDateSafe(ln.pickedUpAt).getTime();
        const e = parseDateSafe(ln.dueReturnAt).getTime();
        if (Number.isNaN(s) || Number.isNaN(e)) continue;
        if (e <= windowStartMs || s >= windowEndMs) continue;
        rawEvents.push({
          id: ln.id,
          type: 'LOAN',
          startMs: s,
          endMs: Math.max(e, s + 2 * 60 * 60 * 1000),
          label: `Dipinjam · ${ln.borrowerName}`,
          subLabel: 'Sedang dipakai',
          loan: ln,
        });
      }

      rawEvents.sort((a, b) => a.startMs - b.startMs);

      const laneEnds: number[] = [];
      const bars: TimelineBar[] = rawEvents.map((ev) => {
        const clampedStart = Math.max(ev.startMs, windowStartMs);
        const clampedEnd = Math.min(ev.endMs, windowEndMs);
        const leftPct = ((clampedStart - windowStartMs) / windowDurationMs) * 100;
        const rawWidthPct = ((clampedEnd - clampedStart) / windowDurationMs) * 100;
        const widthPct = Math.max(rawWidthPct, 4.5);

        let lane = laneEnds.findIndex((endMs) => endMs <= clampedStart);
        if (lane === -1) {
          lane = laneEnds.length;
          laneEnds.push(clampedEnd);
        } else {
          laneEnds[lane] = clampedEnd;
        }

        return {
          id: ev.id,
          type: ev.type,
          label: ev.label,
          subLabel: ev.subLabel,
          leftPct: Math.min(leftPct, 100 - widthPct),
          widthPct,
          lane,
          booking: ev.booking,
          loan: ev.loan,
        };
      });

      map.set(eq.id, { bars, laneCount: Math.max(1, laneEnds.length) });
    }

    return map;
  }, [visibleEquipment, store.bookings, store.loans, windowStartMs, windowEndMs, windowDurationMs]);

  // Bookings overlapping this visible date window for the quick mobile list below
  const windowBookings = useMemo(() => {
    return store.bookings
      .filter((bk) => {
        if (!visibleEquipmentIds.has(bk.equipmentId)) return false;
        const s = parseDateSafe(bk.startAt).getTime();
        const e = parseDateSafe(bk.endAt).getTime();
        return e > windowStartMs && s < windowEndMs;
      })
      .sort((a, b) => a.startAt.localeCompare(b.startAt));
  }, [store.bookings, visibleEquipmentIds, windowStartMs, windowEndMs]);

  const isCurrentTodayWindow = windowStart.getTime() === today.getTime();

  return (
    <div ref={calendarContainer} key="equipment-booking" className="space-y-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button onClick={onBack} className="btn btn-secondary">
          <ArrowLeft className="w-3.5 h-3.5" />
          Beranda
        </button>

        <button
          onClick={() =>
            setBookingModalSeed({
              equipmentId:
                visibleEquipment[0]?.id,
              date: today,
            })
          }
          disabled={store.equipment.length === 0}
          className="btn btn-primary"
        >
          <Plus className="w-3.5 h-3.5" />
          Booking Alat
        </button>
      </div>

      {/* Header + Filter Dropdown */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <span className="tile tile-lg tone-green">
            <CalendarRange className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--ink)] leading-tight">
              Booking Alat
            </h2>
            <div className="flex items-center gap-3 text-[11px] font-semibold text-[var(--ink-3)] mt-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full tl-bar-0" />
                Booking
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full tl-loan" />
                Dipinjam
              </span>
            </div>
          </div>
        </div>

      </div>

      {store.equipment.length > 0 && <section className="booking-equipment-picker" aria-label="Cari dan pilih alat">
        <div className="booking-equipment-filters">
          <label className="booking-equipment-search"><span>Cari barang</span><div><Search size={18} aria-hidden="true" /><input type="search" placeholder="Cari nama barang…" value={equipmentQuery} onChange={event => setEquipmentQuery(event.target.value)} /></div></label>
          <div className="booking-owner-filter"><span id="booking-owner-label">Pemilik</span><Select value={ownerFilter} onChange={setOwnerFilter} ariaLabel="Filter pemilik alat" options={[{ value: 'ALL', label: 'Semua pemilik' }, ...ownerOptions]} /></div>
        </div>
        <div className="booking-equipment-summary"><p role="status">{equipmentQuery || ownerFilter !== 'ALL' ? `${visibleEquipment.length} dari ${store.equipment.length} alat` : `Semua alat · ${store.equipment.length} barang`}</p>{(equipmentQuery || ownerFilter !== 'ALL') && <button type="button" onClick={resetFilters}>Reset filter</button>}</div>
      </section>}

      {/* Date Range Navigator */}
      <div className="card-flat p-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setWindowStart((d) => addDays(d, -daysInView))}
            aria-label="Rentang sebelumnya"
            className="icon-btn sm ghost"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setWindowStart((d) => addDays(d, daysInView))}
            aria-label="Rentang berikutnya"
            className="icon-btn sm ghost"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[13px] font-semibold text-[var(--ink)] tabular-nums">
          {formatRangeLabel(days[0], days[days.length - 1])}
        </p>

        <button
          onClick={() => setWindowStart(today)}
          disabled={isCurrentTodayWindow}
          className={`btn btn-sm ${isCurrentTodayWindow ? 'btn-ghost' : 'btn-soft'}`}
        >
          Hari Ini
        </button>
      </div>

      {/* Empty Equipment Guard */}
      {store.equipment.length === 0 ? (
        <div className="card-flat px-5 py-9 text-center space-y-2">
          <span className="tile tile-lg tone-neutral mx-auto">
            <CalendarRange className="w-5 h-5" />
          </span>
          <p className="text-[14px] font-semibold text-[var(--ink)]">Belum ada alat terdaftar</p>
          <p className="text-[12px] text-[var(--ink-3)]">
            Tambahkan alat dulu di List Alat agar bisa dibooking di kalender.
          </p>
        </div>
      ) : visibleEquipment.length === 0 ? (
        <div className="catalog-empty"><Search size={24} /><strong>Barang tidak ditemukan</strong><p>Coba nama barang lain atau pilih semua pemilik.</p><button type="button" className="btn btn-secondary" onClick={resetFilters}>Tampilkan semua alat</button></div>
      ) : (
        <>
          {/* CALENDAR TIMELINE GRID */}
          <div className="card-flat overflow-hidden">
            <div className="booking-calendar-viewport">
              <div className="min-w-0">
                {/* Timeline Header Row */}
                <div className="flex border-b border-[var(--line)] bg-[var(--surface-2)]">
                  <div className="w-36 sm:w-44 shrink-0 sticky left-0 z-20 bg-[var(--surface-2)] border-r border-[var(--line)] px-3.5 py-3 flex items-center">
                    <span className="section-label">Alat</span>
                  </div>
                  <div className="flex-1 min-w-0 grid" style={dayColumns}>
                    {days.map((day) => {
                      const isToday = day.getTime() === today.getTime();
                      const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                      return (
                        <div
                          key={day.toISOString()}
                          className={`py-2.5 text-center border-r last:border-r-0 border-[var(--line)] ${
                            isToday ? 'tl-today-head' : isWeekend ? 'bg-[var(--surface-3)]/60' : ''
                          }`}
                        >
                          <p
                            className={`text-[10px] font-semibold uppercase tracking-wider ${
                              isToday ? 'text-[var(--accent-text)]' : 'text-[var(--ink-3)]'
                            }`}
                          >
                            {formatDayShort(day)}
                          </p>
                          <div className="mt-1 flex justify-center">
                            <span
                              className={`w-7 h-7 rounded-full text-[12px] font-semibold flex items-center justify-center ${
                                isToday ? 'tl-today-pill' : 'text-[var(--ink)]'
                              }`}
                            >
                              {day.getDate()}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Equipment Timeline Rows */}
                <div className="divide-y divide-[var(--line)]">
                  {visibleEquipment.map((eq, eqIdx) => {
                    const rowInfo = barsByEquipment.get(eq.id) ?? { bars: [], laneCount: 1 };
                    const rowHeightPx = Math.max(58, rowInfo.laneCount * 36 + 18);
                    const barTone = BAR_TONES[eqIdx % BAR_TONES.length];

                    return (
                      <div key={eq.id} className="flex">
                        {/* Sticky Left Equipment Name */}
                        <button type="button" onClick={() => setBookingModalSeed({ equipmentId: eq.id, date: windowStart })} aria-label={`Pilih ${eq.name} untuk booking`} className="booking-equipment-item w-36 sm:w-44 shrink-0 sticky left-0 z-10 bg-[var(--card)] border-r border-[var(--line)] px-3 py-2.5 flex items-center gap-2.5 text-left">
                          <span className="tile tile-sm tone-neutral">
                            <EquipmentCategoryIcon cat={eq.category} className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-[12px] font-semibold text-[var(--ink)] truncate">
                              {eq.name}
                            </p>
                            <p className="text-[10px] text-[var(--ink-3)] truncate mt-0.5">
                              {eq.ownerName}
                            </p>
                          </div>
                        </button>

                        {/* Visible Date Track */}
                        <div
                          className="flex-1 min-w-0 relative grid"
                          style={{ ...dayColumns, minHeight: `${rowHeightPx}px` }}
                        >
                          {/* Clickable Day Cells (Tap empty cell to book on that date!) */}
                          {days.map((day) => {
                            const isToday = day.getTime() === today.getTime();
                            return (
                              <button
                                key={day.toISOString()}
                                type="button"
                                onClick={() =>
                                  setBookingModalSeed({ equipmentId: eq.id, date: day })
                                }
                                title={`Booking ${eq.name} pada ${day.toLocaleDateString('id-ID')}`}
                                aria-label={`Booking ${eq.name} pada ${day.toLocaleDateString('id-ID')}`}
                                className={`h-full border-r last:border-r-0 border-[var(--line)] transition-colors hover:bg-[var(--accent-bg)] cursor-pointer ${
                                  isToday ? 'tl-today-cell' : ''
                                }`}
                              />
                            );
                          })}

                          {/* Overlay Timeline Bars */}
                          {rowInfo.bars.map((bar) => (
                            <button
                              key={bar.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (bar.booking) setSelectedBooking(bar.booking);
                              }}
                              style={{
                                left: `calc(${bar.leftPct}% + 3px)`,
                                width: `calc(${bar.widthPct}% - 6px)`,
                                top: `${9 + bar.lane * 36}px`,
                              }}
                              className={`absolute h-[30px] rounded-[10px] px-2.5 flex items-center gap-1.5 text-left shadow-sm transition-all overflow-hidden z-[5] ${
                                bar.type === 'LOAN'
                                  ? 'tl-loan cursor-default'
                                  : `${barTone} cursor-pointer active:scale-[0.99]`
                              }`}
                            >
                              <span className="text-[11px] font-semibold truncate">
                                {bar.label}
                              </span>
                              <span className="text-[10px] opacity-85 truncate hidden sm:inline">
                                · {bar.subLabel}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-4 py-2.5 bg-[var(--surface-2)] border-t border-[var(--line)] text-[11px] text-[var(--ink-3)] font-medium">
              Ketuk tanggal untuk booking · gunakan panah di atas untuk ganti rentang
            </div>
          </div>

          {/* COMPACT SCHEDULE LIST FOR THIS WEEK */}
          <div className="space-y-2.5">
            <h3 className="section-label px-1">
              Jadwal di Rentang Ini ({windowBookings.length})
            </h3>

            {windowBookings.length === 0 ? (
              <div className="card-flat px-5 py-7 text-center">
                <p className="text-[12px] font-semibold text-[var(--ink-3)]">
                  Belum ada booking di rentang tanggal ini
                </p>
              </div>
            ) : (
              <div className="grid gap-2 lg:grid-cols-2 stagger">
                {windowBookings.map((bk) => {
                  const eq = store.equipment.find((e) => e.id === bk.equipmentId);
                  return (
                    <button
                      key={bk.id}
                      onClick={() => setSelectedBooking(bk)}
                      className="card-modern w-full p-3.5 flex items-center justify-between gap-3 text-left group active:scale-[0.99] tone-green"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="tile">
                          {eq ? (
                            <EquipmentCategoryIcon cat={eq.category} className="w-4 h-4" />
                          ) : (
                            <Calendar className="w-4 h-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-[var(--ink)] truncate">
                            {eq?.name ?? 'Alat'}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--ink-3)] mt-0.5">
                            <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink-2)]">
                              <UserIcon className="w-3 h-3 text-[var(--ink-3)]" />
                              {bk.bookerName}
                            </span>
                            <span className="truncate">{bk.purpose}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="tag" data-tone="info">
                          <Clock className="w-3 h-3" />
                          {formatDateTimeId(bk.startAt)}
                        </span>
                        <p className="text-[10px] text-[var(--ink-3)] font-semibold mt-1">
                          s/d {formatDateTimeId(bk.endAt)}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* CREATE BOOKING MODAL */}
      {bookingModalSeed && (
        <CreateBookingModal
          store={store}
          initialEquipmentId={bookingModalSeed.equipmentId}
          initialDate={bookingModalSeed.date}
          onClose={() => setBookingModalSeed(null)}
        />
      )}

      {/* BOOKING DETAIL MODAL */}
      {selectedBooking && (
        <BookingDetailModal
          booking={selectedBooking}
          equipment={store.equipment.find((e) => e.id === selectedBooking.equipmentId)}
          onDelete={async () => {
            await store.deleteBooking(selectedBooking.id);
          }}
          onClose={() => setSelectedBooking(null)}
        />
      )}
    </div>
  );
};

// --- Create Booking Modal with Conflict Detection ---
const CreateBookingModal: React.FC<{
  store: AppStore;
  initialEquipmentId?: string;
  initialDate?: Date;
  onClose: () => void;
}> = ({ store, initialEquipmentId, initialDate, onClose: onDismiss }) => {
  const baseDate = initialDate ?? new Date();
  const [equipmentId, setEquipmentId] = useState(
    initialEquipmentId || store.equipment[0]?.id || ''
  );
  const [bookerName, setBookerName] = useState('');
  const [purpose, setPurpose] = useState('');
  const [startAt, setStartAt] = useState(() => toDateTimeLocal(baseDate, 8, 0));
  const [endAt, setEndAt] = useState(() => toDateTimeLocal(baseDate, 17, 0));
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const startMs = parseDateSafe(startAt).getTime();
  const endMs = parseDateSafe(endAt).getTime();
  const invalidRange = !Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs <= startMs;

  // Detect schedule conflicts with existing bookings OR active loans
  const conflictInfo = useMemo(() => {
    if (!equipmentId || Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      return null;
    }

    for (const bk of store.bookings) {
      if (bk.equipmentId !== equipmentId) continue;
      const bStart = parseDateSafe(bk.startAt).getTime();
      const bEnd = parseDateSafe(bk.endAt).getTime();
      if (startMs < bEnd && endMs > bStart) {
        return `Bentrok dengan booking ${bk.bookerName} (${formatDateTimeId(
          bk.startAt
        )} – ${formatTimeOnly(bk.endAt)})`;
      }
    }

    for (const ln of store.loans) {
      if (ln.equipmentId !== equipmentId || ln.status !== 'BORROWED') continue;
      const lStart = parseDateSafe(ln.pickedUpAt).getTime();
      const lEnd = parseDateSafe(ln.dueReturnAt).getTime();
      if (startMs < lEnd && endMs > lStart) {
        return `Alat sedang dipinjam ${ln.borrowerName} hingga ${formatDateTimeId(ln.dueReturnAt)}`;
      }
    }

    return null;
  }, [equipmentId, startMs, endMs, store.bookings, store.loans]);

  const canSubmit =
    !submitting &&
    Boolean(equipmentId) &&
    Boolean(bookerName.trim()) &&
    Boolean(purpose.trim()) &&
    !invalidRange &&
    !conflictInfo;

  const { close: onClose, complete, dialogProps } = useModalMotion(onDismiss, { blocked: submitting });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await store.addBooking({
        equipmentId,
        bookerName: bookerName.trim(),
        purpose: purpose.trim(),
        startAt,
        endAt,
      });
      complete();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog {...dialogProps} className="animated-modal modal-shell" aria-label="Booking alat">
      <div className="modal-sheet">
        <div className="modal-head">
          <div className="flex items-center gap-2.5">
            <span className="tile tile-sm tone-green">
              <CalendarRange className="w-4 h-4" />
            </span>
            <h3 className="text-[15px] font-semibold text-[var(--ink)]">Booking Alat</h3>
          </div>
          <button onClick={onClose} aria-label="Tutup" className="modal-x">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <div>
            <label className="field-label">Pilih Alat *</label>
            <Select
              value={equipmentId}
              onChange={setEquipmentId}
              ariaLabel="Pilih alat"
              options={store.equipment.map((eq) => ({
                value: eq.id,
                label: `${eq.name} (${eq.ownerName})`,
              }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="field-label">Nama Pemesan *</label>
              <input
                type="text"
                required
                autoFocus
                placeholder="Nama / PIC"
                value={bookerName}
                onChange={(e) => setBookerName(e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label className="field-label">Keperluan *</label>
              <input
                type="text"
                required
                placeholder="Liputan TM / Foto"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="field-label">Mulai *</label>
              <DateTimePicker required value={startAt} onChange={setStartAt} label="Mulai booking" />
            </div>
            <div>
              <label className="field-label">Selesai *</label>
              <DateTimePicker required value={endAt} onChange={setEndAt} label="Selesai booking" />
            </div>
          </div>

          {invalidRange && (
            <div className="alert-banner flex items-center gap-2" data-tone="crit">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Waktu selesai harus lebih akhir dari waktu mulai.
            </div>
          )}

          {conflictInfo && (
            <div className="alert-banner flex items-start gap-2" data-tone="warn">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{conflictInfo}</span>
            </div>
          )}

          {submitError && (
            <div className="alert-banner" data-tone="crit">
              {submitError}
            </div>
          )}

          <div className="pt-1 flex justify-end gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="btn btn-ghost"
            >
              Batal
            </button>
            <button type="submit" disabled={!canSubmit} className="btn btn-primary">
              {submitting ? 'Menyimpan...' : 'Simpan Booking'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
};

// --- Booking Detail Modal ---
const BookingDetailModal: React.FC<{
  booking: EquipmentBooking;
  equipment?: Equipment;
  onDelete: () => void | Promise<void>;
  onClose: () => void;
}> = ({ booking, equipment, onDelete, onClose: onDismiss }) => {
  const [confirmCancellation, setConfirmCancellation] = useState(false);
  const { close: onClose, complete, dialogProps } = useModalMotion(onDismiss);
  return (
  <dialog {...dialogProps} className="animated-modal modal-shell modal-shell-narrow" aria-label="Detail booking">
    <div className="modal-sheet narrow">
      <div className="modal-head">
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-[var(--ink)] truncate">
            {equipment?.name ?? 'Alat'}
          </h3>
          <p className="text-[12px] text-[var(--ink-3)] truncate">{equipment?.ownerName ?? '-'}</p>
        </div>
        <button onClick={onClose} aria-label="Tutup" className="modal-x">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="modal-body">
        <div className="grid grid-cols-2 gap-2 text-[12px]">
          <div className="info-box">
            <p className="info-label">Pemesan</p>
            <p className="font-semibold text-[var(--ink)] mt-0.5">{booking.bookerName}</p>
          </div>
          <div className="info-box">
            <p className="info-label">Keperluan</p>
            <p className="font-semibold text-[var(--ink)] mt-0.5">{booking.purpose}</p>
          </div>
          <div className="info-box">
            <p className="info-label">Mulai</p>
            <p className="font-semibold text-[var(--ink)] mt-0.5">
              {formatDateTimeId(booking.startAt)}
            </p>
          </div>
          <div className="info-box">
            <p className="info-label">Selesai</p>
            <p className="font-semibold text-[var(--ink)] mt-0.5">
              {formatDateTimeId(booking.endAt)}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => setConfirmCancellation(true)}
            className="btn btn-danger-soft"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Batalkan
          </button>

          <button type="button" onClick={onClose} className="btn btn-primary">
            Tutup
          </button>
        </div>
      </div>
    </div>
    {confirmCancellation && <ConfirmDialog title="Batalkan booking?" message={`Booking ${equipment?.name || 'alat'} atas nama ${booking.bookerName} akan dibatalkan. Jadwal ini akan tersedia kembali.`} confirmLabel="Ya, batalkan booking" onConfirm={onDelete} onClose={confirmed => { setConfirmCancellation(false); if (confirmed) complete(); }} />}
  </dialog>
);
};
