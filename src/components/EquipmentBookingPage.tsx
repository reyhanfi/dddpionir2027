import { DateTimePicker } from './DateTimePicker';
import { ConfirmDialog } from './ConfirmDialog';
import { useModalMotion } from './useModalMotion';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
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
import { Equipment, EquipmentBooking } from '../types';
import { formatDateTimeId } from '../utils/labels';
import { EquipmentCategoryIcon } from './DomainIcons';
import { Select } from './Select';
import { equipmentOwnerOptions, filterEquipment } from '../utils/equipmentSearch';

interface EquipmentBookingPageProps {
  store: AppStore;
  preselectEquipmentId?: string;
  onBack: () => void;
}

const WEEKDAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + delta, 1);
}

function dateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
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

function formatMonthLabel(date: Date): string {
  return date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
}

function formatSelectedDateLabel(date: Date): string {
  return date.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

function formatTimeOnly(str: string): string {
  const d = parseDateSafe(str);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

function overlapsDay(startStr: string, endStr: string, dayStartMs: number, dayEndMs: number): boolean {
  const s = parseDateSafe(startStr).getTime();
  const e = parseDateSafe(endStr).getTime();
  if (Number.isNaN(s) || Number.isNaN(e)) return false;
  return e > dayStartMs && s < dayEndMs;
}

interface DayEvent {
  id: string;
  type: 'BOOKING' | 'LOAN';
  equipmentId: string;
  title: string;
  person: string;
  startAt: string;
  endAt: string;
  booking?: EquipmentBooking;
}

interface WeekSpan {
  id: string;
  type: 'BOOKING' | 'LOAN';
  equipmentId: string;
  label: string;
  toneIndex: number;
  startCol: number; // 0..6
  endCol: number;   // 0..6 inclusive
  lane: number;
  startsHere: boolean;
  endsHere: boolean;
  booking?: EquipmentBooking;
}

const MAX_VISIBLE_LANES = 3;
const BAR_TONES = ['is-tone-0', 'is-tone-1', 'is-tone-2', 'is-tone-3'];

export const EquipmentBookingPage: React.FC<EquipmentBookingPageProps> = ({
  store,
  preselectEquipmentId,
  onBack,
}) => {
  const today = useMemo(() => startOfDay(new Date()), []);
  const todayKey = useMemo(() => dateKey(today), [today]);

  const [viewMonth, setViewMonth] = useState<Date>(() => startOfMonth(today));
  const [selectedDate, setSelectedDate] = useState<Date>(today);
  const [equipmentQuery, setEquipmentQuery] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('ALL');

  const appliedPreselection = useRef<string | null>(null);
  useEffect(() => {
    if (!preselectEquipmentId || appliedPreselection.current === preselectEquipmentId) return;
    const item = store.equipment.find(eq => eq.id === preselectEquipmentId);
    if (item) {
      setEquipmentQuery(item.name);
      appliedPreselection.current = item.id;
    }
  }, [preselectEquipmentId, store.equipment]);

  const [bookingModalSeed, setBookingModalSeed] = useState<{
    equipmentId?: string;
    date?: Date;
  } | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<EquipmentBooking | null>(null);

  const ownerOptions = useMemo(() => equipmentOwnerOptions(store.equipment), [store.equipment]);
  const visibleEquipment = useMemo(
    () => filterEquipment(store.equipment, equipmentQuery, ownerFilter),
    [store.equipment, equipmentQuery, ownerFilter]
  );
  const visibleEquipmentIds = useMemo(
    () => new Set(visibleEquipment.map(eq => eq.id)),
    [visibleEquipment]
  );
  const equipmentById = useMemo(
    () => new Map(store.equipment.map(eq => [eq.id, eq])),
    [store.equipment]
  );
  const hasActiveFilter = Boolean(equipmentQuery.trim()) || ownerFilter !== 'ALL';
  const resetFilters = () => {
    setEquipmentQuery('');
    setOwnerFilter('ALL');
  };

  // Build full-month grid grouped into weeks (Monday–Sunday)
  const monthWeeks = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leadingBlanks = (firstDay.getDay() + 6) % 7; // Monday = 0
    const totalCells = Math.ceil((leadingBlanks + daysInMonth) / 7) * 7;

    const flat = Array.from({ length: totalCells }, (_, idx) => {
      const dayNumber = idx - leadingBlanks + 1;
      if (dayNumber < 1 || dayNumber > daysInMonth) return null;
      return new Date(year, month, dayNumber);
    });

    const weeks: (Date | null)[][] = [];
    for (let i = 0; i < flat.length; i += 7) {
      weeks.push(flat.slice(i, i + 7));
    }
    return weeks;
  }, [viewMonth]);

  const monthCells = useMemo(() => monthWeeks.flat(), [monthWeeks]);

  const equipmentToneById = useMemo(() => {
    const map = new Map<string, number>();
    store.equipment.forEach((eq, idx) => map.set(eq.id, idx % BAR_TONES.length));
    return map;
  }, [store.equipment]);

  // All filtered events (bookings + active loans) for spanning bars
  const allFilteredEvents = useMemo<DayEvent[]>(() => {
    const list: DayEvent[] = [];
    for (const bk of store.bookings) {
      if (!visibleEquipmentIds.has(bk.equipmentId)) continue;
      list.push({
        id: `bk-${bk.id}`,
        type: 'BOOKING',
        equipmentId: bk.equipmentId,
        title: bk.purpose,
        person: bk.bookerName,
        startAt: bk.startAt,
        endAt: bk.endAt,
        booking: bk,
      });
    }
    for (const ln of store.loans) {
      if (ln.status !== 'BORROWED' || !visibleEquipmentIds.has(ln.equipmentId)) continue;
      list.push({
        id: `ln-${ln.id}`,
        type: 'LOAN',
        equipmentId: ln.equipmentId,
        title: 'Sedang dipinjam',
        person: ln.borrowerName,
        startAt: ln.pickedUpAt,
        endAt: ln.dueReturnAt,
      });
    }
    list.sort((a, b) => a.startAt.localeCompare(b.startAt) || b.endAt.localeCompare(a.endAt));
    return list;
  }, [store.bookings, store.loans, visibleEquipmentIds]);

  // Map dayKey -> events overlapping that day (for selected-day list below)
  const eventsByDay = useMemo(() => {
    const map = new Map<string, DayEvent[]>();
    const DAY_MS = 24 * 60 * 60 * 1000;

    for (const day of monthCells) {
      if (!day) continue;
      const dayStartMs = day.getTime();
      const dayEndMs = dayStartMs + DAY_MS;
      const events = allFilteredEvents.filter((ev) =>
        overlapsDay(ev.startAt, ev.endAt, dayStartMs, dayEndMs)
      );
      if (events.length > 0) {
        map.set(dateKey(day), events);
      }
    }
    return map;
  }, [monthCells, allFilteredEvents]);

  // Compute connected horizontal spans per week row
  const weekSpans = useMemo(() => {
    const DAY_MS = 24 * 60 * 60 * 1000;
    return monthWeeks.map((week) => {
      const candidates: Omit<WeekSpan, 'lane'>[] = [];

      for (const ev of allFilteredEvents) {
        const sMs = parseDateSafe(ev.startAt).getTime();
        const eMs = parseDateSafe(ev.endAt).getTime();
        if (Number.isNaN(sMs) || Number.isNaN(eMs)) continue;

        let startCol = -1;
        let endCol = -1;
        for (let col = 0; col < 7; col++) {
          const day = week[col];
          if (!day) continue;
          const dayStartMs = day.getTime();
          if (overlapsDay(ev.startAt, ev.endAt, dayStartMs, dayStartMs + DAY_MS)) {
            if (startCol === -1) startCol = col;
            endCol = col;
          }
        }
        if (startCol === -1 || endCol === -1) continue;

        const firstDay = week[startCol]!;
        const lastDay = week[endCol]!;
        const startsHere = sMs >= firstDay.getTime();
        const endsHere = eMs <= lastDay.getTime() + DAY_MS;
        const eq = equipmentById.get(ev.equipmentId);

        candidates.push({
          id: ev.id,
          type: ev.type,
          equipmentId: ev.equipmentId,
          label: eq?.name ?? ev.person,
          toneIndex: equipmentToneById.get(ev.equipmentId) ?? 0,
          startCol,
          endCol,
          startsHere,
          endsHere,
          booking: ev.booking,
        });
      }

      candidates.sort(
        (a, b) => a.startCol - b.startCol || (b.endCol - b.startCol) - (a.endCol - a.startCol)
      );

      // Assign lanes so overlapping bars stack neatly without colliding
      const laneEndCol: number[] = [];
      const spans: WeekSpan[] = [];
      let hiddenCount = 0;

      for (const item of candidates) {
        let lane = laneEndCol.findIndex((end) => end < item.startCol);
        if (lane === -1) {
          lane = laneEndCol.length;
          laneEndCol.push(item.endCol);
        } else {
          laneEndCol[lane] = item.endCol;
        }
        if (lane < MAX_VISIBLE_LANES) {
          spans.push({ ...item, lane });
        } else {
          hiddenCount++;
        }
      }

      const laneCount = Math.min(laneEndCol.length, MAX_VISIBLE_LANES);
      return { spans, laneCount, hiddenCount };
    });
  }, [monthWeeks, allFilteredEvents, equipmentById, equipmentToneById]);

  const selectedKey = dateKey(selectedDate);
  const selectedEvents = eventsByDay.get(selectedKey) ?? [];
  const isCurrentMonth =
    viewMonth.getFullYear() === today.getFullYear() &&
    viewMonth.getMonth() === today.getMonth();

  const shiftMonth = (delta: number) => {
    const nextMonth = addMonths(viewMonth, delta);
    setViewMonth(nextMonth);
    if (
      nextMonth.getFullYear() === today.getFullYear() &&
      nextMonth.getMonth() === today.getMonth()
    ) {
      setSelectedDate(today);
    } else {
      setSelectedDate(nextMonth);
    }
  };

  const goToday = () => {
    setViewMonth(startOfMonth(today));
    setSelectedDate(today);
  };

  const openBookingForDate = (date: Date) => {
    setBookingModalSeed({
      equipmentId: visibleEquipment[0]?.id ?? store.equipment[0]?.id,
      date,
    });
  };

  return (
    <div key="equipment-booking" className="space-y-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button onClick={onBack} className="btn btn-secondary">
          <ArrowLeft className="w-3.5 h-3.5" />
          List Alat
        </button>

        <button
          onClick={() => openBookingForDate(selectedDate)}
          disabled={store.equipment.length === 0}
          className="btn btn-primary"
        >
          <Plus className="w-3.5 h-3.5" />
          Booking Alat
        </button>
      </div>

      {/* Compact Filter Row */}
      {store.equipment.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_180px] gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--ink-3)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              placeholder="Cari alat..."
              value={equipmentQuery}
              onChange={(e) => setEquipmentQuery(e.target.value)}
              className="input input-icon input-clear"
            />
            {equipmentQuery && (
              <button
                type="button"
                onClick={() => setEquipmentQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <Select
            value={ownerFilter}
            onChange={setOwnerFilter}
            ariaLabel="Filter pemilik alat"
            options={[{ value: 'ALL', label: 'Semua pemilik' }, ...ownerOptions]}
          />
        </div>
      )}

      {store.equipment.length === 0 ? (
        <div className="card-flat px-5 py-9 text-center space-y-2">
          <span className="tile tile-lg tone-neutral mx-auto">
            <CalendarRange className="w-5 h-5" />
          </span>
          <p className="text-[14px] font-semibold text-[var(--ink)]">Belum ada alat terdaftar</p>
        </div>
      ) : visibleEquipment.length === 0 ? (
        <div className="card-flat px-5 py-8 text-center space-y-3">
          <p className="text-[13px] font-semibold text-[var(--ink-2)]">Barang tidak ditemukan</p>
          {hasActiveFilter && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={resetFilters}>
              Reset filter
            </button>
          )}
        </div>
      ) : (
        <>
          {/* FULL MONTH CALENDAR */}
          <section className="month-cal-card" aria-label="Kalender booking bulanan">
            <div className="month-cal-head">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Bulan sebelumnya"
                className="icon-btn sm ghost"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="month-cal-title">
                <h2>{formatMonthLabel(viewMonth)}</h2>
                {!isCurrentMonth && (
                  <button type="button" onClick={goToday} className="month-cal-today-btn">
                    Hari ini
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Bulan berikutnya"
                className="icon-btn sm ghost"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="month-cal-weekdays" aria-hidden="true">
              {WEEKDAYS.map((wd) => (
                <span key={wd}>{wd}</span>
              ))}
            </div>

            <div className="month-cal-weeks" role="grid" aria-label={formatMonthLabel(viewMonth)}>
              {monthWeeks.map((week, weekIdx) => {
                const { spans, laneCount } = weekSpans[weekIdx];
                return (
                  <div
                    key={`week-${weekIdx}`}
                    className="month-cal-week"
                    style={{ '--cal-lanes': Math.max(laneCount, 1) } as React.CSSProperties}
                    role="row"
                  >
                    <div className="month-cal-week-cells">
                      {week.map((day, colIdx) => {
                        if (!day) {
                          return (
                            <div
                              key={`blank-${weekIdx}-${colIdx}`}
                              className="month-cal-cell is-empty"
                              aria-hidden="true"
                            />
                          );
                        }
                        const key = dateKey(day);
                        const dayEvents = eventsByDay.get(key) ?? [];
                        const isToday = key === todayKey;
                        const isSelected = key === selectedKey;

                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setSelectedDate(day)}
                            aria-pressed={isSelected}
                            aria-label={`${day.toLocaleDateString('id-ID', {
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            })}${dayEvents.length ? `, ${dayEvents.length} jadwal` : ''}`}
                            className={`month-cal-cell${isToday ? ' is-today' : ''}${isSelected ? ' is-selected' : ''}`}
                          >
                            <span className="month-cal-num">{day.getDate()}</span>
                          </button>
                        );
                      })}
                    </div>

                    {spans.length > 0 && (
                      <div className="month-cal-bars" aria-hidden="true">
                        {spans.map((span) => (
                          <div
                            key={`${weekIdx}-${span.id}`}
                            className={`month-cal-bar${span.type === 'LOAN' ? ' is-loan' : ` ${BAR_TONES[span.toneIndex]}`}${span.startsHere ? ' is-start' : ''}${span.endsHere ? ' is-end' : ''}`}
                            style={{
                              gridColumn: `${span.startCol + 1} / ${span.endCol + 2}`,
                              gridRow: span.lane + 1,
                            }}
                          >
                            <span>{span.label}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* SELECTED DAY SCHEDULE */}
          <section className="space-y-2.5" aria-label="Jadwal tanggal terpilih">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <h3 className="text-[14px] font-semibold text-[var(--ink)] capitalize">
                {formatSelectedDateLabel(selectedDate)}
              </h3>
              <button
                type="button"
                onClick={() => openBookingForDate(selectedDate)}
                className="btn btn-soft btn-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                Booking
              </button>
            </div>

            {selectedEvents.length === 0 ? (
              <div className="card-flat px-5 py-6 text-center">
                <p className="text-[12px] font-semibold text-[var(--ink-3)]">
                  Kosong
                </p>
              </div>
            ) : (
              <div className="grid gap-2 lg:grid-cols-2">
                {selectedEvents.map((ev) => {
                  const eq = equipmentById.get(ev.equipmentId);
                  const isLoan = ev.type === 'LOAN';
                  const content = (
                    <>
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="tile">
                          {eq ? (
                            <EquipmentCategoryIcon cat={eq.category} className="w-4 h-4" />
                          ) : (
                            <CalendarRange className="w-4 h-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-[var(--ink)] truncate">
                            {eq?.name ?? 'Alat'}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--ink-3)] mt-0.5">
                            <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink-2)]">
                              <UserIcon className="w-3 h-3 text-[var(--ink-3)]" />
                              {ev.person}
                            </span>
                            <span className="truncate">{ev.title}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="tag" data-tone={isLoan ? 'warn' : 'info'}>
                          <Clock className="w-3 h-3" />
                          {isLoan ? 'Dipinjam' : `${formatTimeOnly(ev.startAt)}–${formatTimeOnly(ev.endAt)}`}
                        </span>
                      </div>
                    </>
                  );

                  if (ev.booking) {
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setSelectedBooking(ev.booking!)}
                        className="card-modern w-full p-3.5 flex items-center justify-between gap-3 text-left group active:scale-[0.99] tone-green"
                      >
                        {content}
                      </button>
                    );
                  }

                  return (
                    <div
                      key={ev.id}
                      className="card-flat w-full p-3.5 flex items-center justify-between gap-3 text-left tone-amber"
                    >
                      {content}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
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
          equipment={equipmentById.get(selectedBooking.equipmentId)}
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
      {confirmCancellation && (
        <ConfirmDialog
          title="Batalkan booking?"
          message={`Booking ${equipment?.name || 'alat'} atas nama ${booking.bookerName} akan dibatalkan. Jadwal ini akan tersedia kembali.`}
          confirmLabel="Ya, batalkan booking"
          onConfirm={onDelete}
          onClose={(confirmed) => {
            setConfirmCancellation(false);
            if (confirmed) complete();
          }}
        />
      )}
    </dialog>
  );
};
