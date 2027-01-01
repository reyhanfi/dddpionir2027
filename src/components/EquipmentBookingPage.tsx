import { PageSkeleton } from './Skeleton';
import { BorrowFormModal } from './EquipmentDetailPage';
import { canManageRecord, isReserved, timeRangeError } from '../utils/bookingFlow';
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
import { formatBookingRange, layoutBookingWeek, overlapsCalendarDay } from '../utils/bookingCalendar';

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

interface DayEvent {
  id: string;
  type: 'BOOKING' | 'LOAN';
  equipmentId: string;
  title: string;
  person: string;
  startAt: string;
  endAt: string;
  dueAt?: string;
  overdue?: boolean;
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
  const [calendarView, setCalendarView] = useState<'calendar' | 'agenda'>(() => window.matchMedia('(max-width: 639px)').matches ? 'agenda' : 'calendar');
  const [onlyMine, setOnlyMine] = useState(false);
  const [pickup, setPickup] = useState<EquipmentBooking | null>(null);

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
  const scheduleRef = useRef<HTMLElement>(null);
  const showDaySchedule = (day: Date) => {
    setSelectedDate(day);
    scheduleRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
  };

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
      if (!visibleEquipmentIds.has(bk.equipmentId) || !isReserved(bk) || (onlyMine && bk.bookerId !== store.currentMemberId)) continue;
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
      if (ln.status !== 'BORROWED' || !visibleEquipmentIds.has(ln.equipmentId) || !Number.isFinite(new Date(ln.dueReturnAt).getTime()) || (onlyMine && ln.borrowerId !== store.currentMemberId)) continue;
      list.push({
        id: `ln-${ln.id}`,
        type: 'LOAN',
        equipmentId: ln.equipmentId,
        title: 'Sedang dipinjam',
        person: ln.borrowerName,
        startAt: ln.pickedUpAt,
        endAt: new Date(Math.max(new Date(ln.dueReturnAt).getTime(), Date.now() + 1)).toISOString(),
        dueAt: ln.dueReturnAt,
        overdue: new Date(ln.dueReturnAt).getTime() < Date.now(),
      });
    }
    list.sort((a, b) => a.startAt.localeCompare(b.startAt) || b.endAt.localeCompare(a.endAt));
    return list;
  }, [store.bookings, store.loans, visibleEquipmentIds, onlyMine, store.currentMemberId]);

  // Map dayKey -> events overlapping that day (for selected-day list below)
  const eventsByDay = useMemo(() => {
    const map = new Map<string, DayEvent[]>();
    for (const day of monthCells) {
      if (!day) continue;
      const events = allFilteredEvents.filter((ev) =>
        overlapsCalendarDay(ev.startAt, ev.endAt, day)
      );
      if (events.length > 0) {
        map.set(dateKey(day), events);
      }
    }
    return map;
  }, [monthCells, allFilteredEvents]);

  // Each week uses distinct lanes; overflow remains available in the day list.
  const weekSpans = useMemo(() => monthWeeks.map(week =>
    layoutBookingWeek(week, allFilteredEvents, MAX_VISIBLE_LANES)
  ), [monthWeeks, allFilteredEvents]);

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

  const renderEvent = (ev: DayEvent) => {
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

                      <div className="booking-event-timing">
                        <span className="tag" data-tone={isLoan ? 'warn' : 'info'}>
                          <Clock className="w-3 h-3" />
                          {isLoan ? ev.overdue ? 'Dipinjam · terlambat' : 'Dipinjam' : 'Booking'}
                        </span>
                        <span className="booking-event-range">{formatBookingRange(ev.startAt, ev.dueAt ?? ev.endAt)}</span>
                      </div>
                    </>
                  );

                  if (ev.booking) {
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setSelectedBooking(ev.booking!)}
                        className="card-modern booking-event-card w-full p-3.5 text-left group tone-green"
                      >
                        {content}
                      </button>
                    );
                  }

                  return (
                    <div
                      key={ev.id}
                      className="card-flat booking-event-card w-full p-3.5 text-left tone-amber"
                    >
                      {content}
                    </div>
                  );

  };

  if (store.loading && !store.equipment.length) return <PageSkeleton />;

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
          <div className="booking-view-tools">
            <div className="segmented-control" role="group" aria-label="Tampilan jadwal">
              <button type="button" aria-pressed={calendarView === 'calendar'} onClick={() => setCalendarView('calendar')}>Kalender</button>
              <button type="button" aria-pressed={calendarView === 'agenda'} onClick={() => setCalendarView('agenda')}>Agenda</button>
            </div>
            <label className="checkbox-control"><input type="checkbox" checked={onlyMine} onChange={e => setOnlyMine(e.target.checked)} />Jadwal saya</label>
          </div>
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

            <div className="month-cal-legend"><span><i className="is-booking" />Booking</span><span><i className="is-loan" />Dipinjam</span><span className="month-cal-hint">{calendarView === 'calendar' ? 'Pilih tanggal untuk semua jadwal' : 'Ketuk jadwal untuk melihat detail'}</span></div>
            {calendarView === 'calendar' && <>
            <div className="month-cal-weekdays" aria-hidden="true">
              {WEEKDAYS.map((wd) => (
                <span key={wd}>{wd}</span>
              ))}
            </div>

            <div className="month-cal-weeks" role="group" aria-label={formatMonthLabel(viewMonth)}>
              {monthWeeks.map((week, weekIdx) => {
                const { spans, laneCount, hiddenByDay } = weekSpans[weekIdx];
                return (
                  <div
                    key={`week-${weekIdx}`}
                    className="month-cal-week"
                    style={{ '--cal-lanes': Math.max(laneCount, 1), '--cal-more': hiddenByDay.some(Boolean) ? 30 : 0 } as React.CSSProperties}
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
                      <div className="month-cal-bars">
                        {spans.map(span => {
                          const ev = span.event;
                          const label = equipmentById.get(ev.equipmentId)?.name ?? 'Alat';
                          const range = formatBookingRange(ev.startAt, ev.dueAt ?? ev.endAt);
                          return <button
                            key={`${weekIdx}-${ev.id}`}
                            type="button"
                            className={`month-cal-bar${ev.type === 'LOAN' ? ' is-loan' : ` ${BAR_TONES[equipmentToneById.get(ev.equipmentId) ?? 0]}`}${span.startsHere ? ' is-start' : ' is-continued'}${span.endsHere ? ' is-end' : ' is-continuing'}`}
                            style={{ gridColumn: `${span.startCol + 1} / ${span.endCol + 2}`, gridRow: span.lane + 1 }}
                            title={`${label} · ${ev.person} · ${range}`}
                            aria-label={`${ev.type === 'LOAN' ? 'Dipinjam' : 'Booking'} ${label}, ${ev.person}, ${range}`}
                            onClick={() => { if (ev.booking) setSelectedBooking(ev.booking); else showDaySchedule(week[span.startCol]!); }}
                          >
                            {!span.startsHere && <span className="month-cal-continuation" aria-hidden="true">‹</span>}
                            <span className="month-cal-bar-label">{label}<span className="month-cal-bar-person"> · {ev.person}</span></span>
                            {!span.endsHere && <span className="month-cal-continuation" aria-hidden="true">›</span>}
                          </button>;
                        })}
                      </div>
                    )}
                    {hiddenByDay.some(Boolean) && <div className="month-cal-overflow">
                      {hiddenByDay.map((count, col) => count > 0 && week[col] && <button
                        key={col} type="button" style={{ gridColumn: col + 1 }}
                        aria-label={`${count} jadwal lainnya pada ${formatSelectedDateLabel(week[col]!)}`}
                        onClick={() => showDaySchedule(week[col]!)}
                      >+{count}<span> lagi</span></button>)}
                    </div>}
                  </div>
                );
              })}
            </div>
            </>}
            {calendarView === 'agenda' && <div className="booking-agenda">
              {eventsByDay.size === 0 ? <div className="empty-state"><CalendarRange size={26} /><h3>Tidak ada jadwal bulan ini</h3><p>Ganti bulan atau buat booking untuk menjadwalkan peminjaman.</p><button type="button" className="btn btn-secondary" onClick={() => openBookingForDate(selectedDate)}>Buat booking</button></div> : Array.from(eventsByDay.entries()).map(([day, events]) => <section key={day} aria-label={`Agenda ${day}`} className="agenda-day"><h3>{formatSelectedDateLabel(new Date(`${day}T00:00:00`))}<span>{events.length} jadwal</span></h3><div className="grid gap-2 lg:grid-cols-2">{events.map(renderEvent)}</div></section>)}
            </div>}
          </section>

          {/* SELECTED DAY SCHEDULE */}
          {calendarView === 'calendar' && <section ref={scheduleRef} className="booking-day-schedule space-y-2.5" aria-label="Jadwal tanggal terpilih">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <h3 className="text-[14px] font-semibold text-[var(--ink)] capitalize">
                {formatSelectedDateLabel(selectedDate)} <span className="booking-schedule-count">{selectedEvents.length} jadwal</span>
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
                  Tidak ada jadwal pada tanggal ini. Pilih tanggal lain atau buat booking.
                </p>
              </div>
            ) : (
              <div className="grid gap-2 lg:grid-cols-2">
                {selectedEvents.map(renderEvent)}
              </div>
            )}
          </section>}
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

      {pickup && equipmentById.get(pickup.equipmentId) && <BorrowFormModal store={store} equipment={equipmentById.get(pickup.equipmentId)!} booking={pickup} onClose={() => setPickup(null)} />}
      {/* BOOKING DETAIL MODAL */}
      {selectedBooking && (
        <BookingDetailModal
          booking={selectedBooking}
          equipment={equipmentById.get(selectedBooking.equipmentId)}
          canManage={canManageRecord(selectedBooking.bookerId, store.currentMemberId, store.isOrganizer)}
          canPickup={isReserved(selectedBooking) && new Date(selectedBooking.endAt).getTime() > Date.now() && !store.getEquipmentActiveLoan(selectedBooking.equipmentId)}
          onPickup={() => setPickup(selectedBooking)}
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
  const bookerName = store.currentMemberName;
  const [purpose, setPurpose] = useState('');
  const [startAt, setStartAt] = useState(() => {
    const target = dateKey(baseDate) === dateKey(new Date()) ? new Date(Math.ceil((Date.now() + 15 * 60000) / (15 * 60000)) * 15 * 60000) : new Date(baseDate);
    return toDateTimeLocal(target, dateKey(baseDate) === dateKey(new Date()) ? target.getHours() : 8, dateKey(baseDate) === dateKey(new Date()) ? target.getMinutes() : 0);
  });
  const [endAt, setEndAt] = useState(() => { const target = parseDateSafe(startAt); target.setHours(target.getHours() + 1); return toDateTimeLocal(target, target.getHours(), target.getMinutes()); });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const startMs = parseDateSafe(startAt).getTime();
  const endMs = parseDateSafe(endAt).getTime();
  const rangeError = timeRangeError(startAt, endAt);
  const invalidRange = Boolean(rangeError);

  const conflictInfo = useMemo(() => {
    if (!equipmentId || Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
      return null;
    }

    for (const bk of store.bookings) {
      if (bk.equipmentId !== equipmentId || !isReserved(bk)) continue;
      const bStart = parseDateSafe(bk.startAt).getTime();
      const bEnd = parseDateSafe(bk.endAt).getTime();
      if (startMs < bEnd && endMs > bStart) {
        return `Bentrok dengan booking ${bk.bookerName} (${formatBookingRange(bk.startAt, bk.endAt)})`;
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
                readOnly
              aria-describedby="booking-identity-hint"
                className="input"
              />
            </div>
            <div>
              <label className="field-label">Keperluan *</label>
              <input
                type="text"
                required
                maxLength={300}
                placeholder="Liputan TM / Foto"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="input"
              />
            </div>
          </div>

          <p className="field-hint" id="booking-identity-hint">Pemesan mengikuti akunmu. Barang belum dianggap diambil sampai pengambilan dikonfirmasi.</p>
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
              {rangeError}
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
  canManage: boolean;
  canPickup: boolean;
  onPickup: () => void;
  onClose: () => void;
}> = ({ booking, equipment, onDelete, canManage, canPickup, onPickup, onClose: onDismiss }) => {
  const [confirmCancellation, setConfirmCancellation] = useState(false);
  const pickupAfterClose = useRef(false);
  const { close: onClose, complete, dialogProps } = useModalMotion(() => { onDismiss(); if (pickupAfterClose.current) onPickup(); });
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
                {new Date(booking.startAt).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
            <div className="info-box">
              <p className="info-label">Selesai</p>
              <p className="font-semibold text-[var(--ink)] mt-0.5">
                {new Date(booking.endAt).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          </div>

          <div className="flow-summary"><strong>Booking belum berarti dipinjam</strong><span>{canManage ? 'Konfirmasikan pengambilan saat barang benar-benar diambil.' : 'Hanya pemesan atau admin yang bisa mengubah booking ini.'}</span></div>
          {canManage && canPickup && <button type="button" className="btn btn-primary btn-block" onClick={() => { pickupAfterClose.current = true; complete(); }}>Konfirmasi pengambilan</button>}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {canManage && isReserved(booking) && <button
              type="button"
              onClick={() => setConfirmCancellation(true)}
              className="btn btn-danger-soft"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Batalkan booking
            </button>}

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
