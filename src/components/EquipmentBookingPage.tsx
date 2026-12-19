import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CalendarRange,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { Equipment, EquipmentBooking, EquipmentLoan } from '../types';
import { formatDateTimeId } from '../utils/labels';
import { EquipmentCategoryIcon } from './DomainIcons';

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

const BOOKING_BAR_COLORS = [
  'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-600/20',
  'bg-violet-600 hover:bg-violet-700 text-white shadow-violet-600/20',
  'bg-sky-600 hover:bg-sky-700 text-white shadow-sky-600/20',
  'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20',
];

export const EquipmentBookingPage: React.FC<EquipmentBookingPageProps> = ({
  store,
  preselectEquipmentId,
  onBack,
}) => {
  const today = useMemo(() => startOfDay(new Date()), []);
  const [windowStart, setWindowStart] = useState<Date>(today);
  const [equipmentFilter, setEquipmentFilter] = useState<string>(preselectEquipmentId ?? 'ALL');
  const [bookingModalSeed, setBookingModalSeed] = useState<{
    equipmentId?: string;
    date?: Date;
  } | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<EquipmentBooking | null>(null);

  const days = useMemo(
    () => Array.from({ length: DAYS_IN_VIEW }, (_, i) => addDays(windowStart, i)),
    [windowStart]
  );

  const windowStartMs = windowStart.getTime();
  const windowEndMs = addDays(windowStart, DAYS_IN_VIEW).getTime();
  const windowDurationMs = windowEndMs - windowStartMs;

  const visibleEquipment = useMemo(() => {
    if (equipmentFilter === 'ALL') return store.equipment;
    return store.equipment.filter((e) => e.id === equipmentFilter);
  }, [store.equipment, equipmentFilter]);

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

      // Bookings for this equipment overlapping the 7-day window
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

  // Bookings overlapping this 7-day window for the quick mobile list below
  const windowBookings = useMemo(() => {
    return store.bookings
      .filter((bk) => {
        if (equipmentFilter !== 'ALL' && bk.equipmentId !== equipmentFilter) return false;
        const s = parseDateSafe(bk.startAt).getTime();
        const e = parseDateSafe(bk.endAt).getTime();
        return e > windowStartMs && s < windowEndMs;
      })
      .sort((a, b) => a.startAt.localeCompare(b.startAt));
  }, [store.bookings, equipmentFilter, windowStartMs, windowEndMs]);

  const isCurrentTodayWindow = windowStart.getTime() === today.getTime();

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-200/80 text-xs font-bold text-zinc-700 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali
        </button>

        <button
          onClick={() =>
            setBookingModalSeed({
              equipmentId:
                equipmentFilter !== 'ALL' ? equipmentFilter : store.equipment[0]?.id,
              date: today,
            })
          }
          disabled={store.equipment.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 disabled:bg-zinc-300 disabled:cursor-not-allowed text-white text-xs font-bold shadow-xs cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Booking Alat
        </button>
      </div>

      {/* Header + Filter Dropdown */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-indigo-500/12 text-indigo-600 flex items-center justify-center shrink-0">
            <CalendarRange className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-zinc-950 leading-tight">Booking Alat</h2>
            <div className="flex items-center gap-3 text-[11px] font-semibold text-zinc-400 mt-0.5">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-indigo-600" />
                Booking
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                Dipinjam
              </span>
            </div>
          </div>
        </div>

        {store.equipment.length > 0 && (
          <div className="relative">
            <select
              value={equipmentFilter}
              onChange={(e) => setEquipmentFilter(e.target.value)}
              aria-label="Filter alat"
              className="appearance-none rounded-2xl bg-white border border-zinc-200/90 pl-3.5 pr-8 py-2 text-xs font-bold text-zinc-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer max-w-[200px] truncate"
            >
              <option value="ALL">Semua Alat ({store.equipment.length})</option>
              {store.equipment.map((eq) => (
                <option key={eq.id} value={eq.id}>
                  {eq.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
          </div>
        )}
      </div>

      {/* Week Range Navigator */}
      <div className="card-modern rounded-2xl p-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setWindowStart((d) => addDays(d, -7))}
            aria-label="Minggu sebelumnya"
            className="p-2 rounded-xl hover:bg-zinc-100 text-zinc-600 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setWindowStart((d) => addDays(d, 7))}
            aria-label="Minggu berikutnya"
            className="p-2 rounded-xl hover:bg-zinc-100 text-zinc-600 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs sm:text-sm font-extrabold text-zinc-900">
          {formatRangeLabel(days[0], days[days.length - 1])}
        </p>

        <button
          onClick={() => setWindowStart(today)}
          disabled={isCurrentTodayWindow}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
            isCurrentTodayWindow
              ? 'bg-zinc-100 text-zinc-400 cursor-default'
              : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
          }`}
        >
          Hari Ini
        </button>
      </div>

      {/* Empty Equipment Guard */}
      {store.equipment.length === 0 ? (
        <div className="card-modern rounded-3xl p-8 text-center space-y-2">
          <CalendarRange className="w-8 h-8 text-zinc-300 mx-auto" />
          <p className="text-sm font-bold text-zinc-700">Belum ada alat terdaftar</p>
          <p className="text-xs text-zinc-400">
            Tambahkan alat dulu di List Alat agar bisa dibooking di kalender.
          </p>
        </div>
      ) : (
        <>
          {/* CALENDAR TIMELINE GRID */}
          <div className="card-modern rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <div className="min-w-[640px]">
                {/* Timeline Header Row */}
                <div className="flex border-b border-zinc-100 bg-zinc-50/70">
                  <div className="w-36 sm:w-44 shrink-0 sticky left-0 z-20 bg-zinc-50/95 backdrop-blur-xs border-r border-zinc-200/70 px-3.5 py-3 flex items-center">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                      Alat
                    </span>
                  </div>
                  <div className="flex-1 grid grid-cols-7">
                    {days.map((day) => {
                      const isToday = day.getTime() === today.getTime();
                      const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                      return (
                        <div
                          key={day.toISOString()}
                          className={`py-2.5 text-center border-r last:border-r-0 border-zinc-100 ${
                            isToday ? 'bg-indigo-50/70' : isWeekend ? 'bg-zinc-50/50' : ''
                          }`}
                        >
                          <p
                            className={`text-[10px] font-bold uppercase ${
                              isToday ? 'text-indigo-600' : 'text-zinc-400'
                            }`}
                          >
                            {formatDayShort(day)}
                          </p>
                          <div className="mt-1 flex justify-center">
                            <span
                              className={`w-7 h-7 rounded-full text-xs font-extrabold flex items-center justify-center ${
                                isToday ? 'bg-zinc-950 text-white shadow-xs' : 'text-zinc-800'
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
                <div className="divide-y divide-zinc-100">
                  {visibleEquipment.map((eq, eqIdx) => {
                    const rowInfo = barsByEquipment.get(eq.id) ?? { bars: [], laneCount: 1 };
                    const rowHeightPx = Math.max(58, rowInfo.laneCount * 36 + 18);
                    const barColor = BOOKING_BAR_COLORS[eqIdx % BOOKING_BAR_COLORS.length];

                    return (
                      <div key={eq.id} className="flex">
                        {/* Sticky Left Equipment Name */}
                        <div className="w-36 sm:w-44 shrink-0 sticky left-0 z-10 bg-white/95 backdrop-blur-xs border-r border-zinc-200/70 px-3 py-2.5 flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl bg-zinc-100 text-zinc-600 flex items-center justify-center shrink-0">
                            <EquipmentCategoryIcon cat={eq.category} className="w-3.5 h-3.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-zinc-900 truncate">{eq.name}</p>
                            <p className="text-[10px] text-zinc-400 truncate">{eq.ownerName}</p>
                          </div>
                        </div>

                        {/* 7-Day Track */}
                        <div
                          className="flex-1 relative grid grid-cols-7"
                          style={{ minHeight: `${rowHeightPx}px` }}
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
                                className={`h-full border-r last:border-r-0 border-zinc-100 transition-colors hover:bg-indigo-50/50 cursor-pointer ${
                                  isToday ? 'bg-indigo-50/35' : ''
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
                              className={`absolute h-[30px] rounded-xl px-2.5 flex items-center gap-1.5 text-left shadow-sm transition-all overflow-hidden z-[5] ${
                                bar.type === 'LOAN'
                                  ? 'bg-amber-500 text-white cursor-default'
                                  : `${barColor} cursor-pointer active:scale-[0.99]`
                              }`}
                            >
                              <span className="text-[11px] font-extrabold truncate">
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

            <div className="px-4 py-2.5 bg-zinc-50/80 border-t border-zinc-100 text-[11px] text-zinc-400 font-medium flex items-center justify-between">
              <span>Ketuk kotak tanggal untuk booking cepat · geser ke samping di HP</span>
            </div>
          </div>

          {/* COMPACT SCHEDULE LIST FOR THIS WEEK */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-400">
                Jadwal Minggu Ini ({windowBookings.length})
              </h3>
            </div>

            {windowBookings.length === 0 ? (
              <div className="card-modern rounded-2xl p-6 text-center">
                <p className="text-xs font-bold text-zinc-400">
                  Belum ada booking di rentang tanggal ini
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {windowBookings.map((bk) => {
                  const eq = store.equipment.find((e) => e.id === bk.equipmentId);
                  return (
                    <button
                      key={bk.id}
                      onClick={() => setSelectedBooking(bk)}
                      className="w-full card-modern rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left group transition-all active:scale-[0.99] cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-indigo-500/12 text-indigo-600 flex items-center justify-center shrink-0">
                          {eq ? (
                            <EquipmentCategoryIcon cat={eq.category} className="w-4 h-4" />
                          ) : (
                            <Calendar className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-zinc-950 truncate group-hover:text-indigo-600">
                            {eq?.name ?? 'Alat'}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-zinc-500 mt-0.5">
                            <span className="inline-flex items-center gap-1 font-semibold text-zinc-700">
                              <UserIcon className="w-3 h-3 text-zinc-400" />
                              {bk.bookerName}
                            </span>
                            <span className="truncate">{bk.purpose}</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700">
                          <Clock className="w-3 h-3" />
                          {formatDateTimeId(bk.startAt)}
                        </span>
                        <p className="text-[10px] text-zinc-400 font-semibold mt-0.5">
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
            setSelectedBooking(null);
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
}> = ({ store, initialEquipmentId, initialDate, onClose }) => {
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
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarRange className="w-4 h-4 text-indigo-600" />
            <h3 className="font-extrabold text-zinc-950 text-sm">Booking Alat</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">Pilih Alat *</label>
            <select
              required
              value={equipmentId}
              onChange={(e) => setEquipmentId(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
            >
              {store.equipment.map((eq) => (
                <option key={eq.id} value={eq.id}>
                  {eq.name} ({eq.ownerName})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">Nama Pemesan *</label>
              <input
                type="text"
                required
                autoFocus
                placeholder="Nama / PIC"
                value={bookerName}
                onChange={(e) => setBookerName(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">Keperluan *</label>
              <input
                type="text"
                required
                placeholder="Liputan TM / Foto"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">Mulai *</label>
              <input
                type="datetime-local"
                required
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">Selesai *</label>
              <input
                type="datetime-local"
                required
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs"
              />
            </div>
          </div>

          {invalidRange && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Waktu selesai harus lebih akhir dari waktu mulai.
            </div>
          )}

          {conflictInfo && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{conflictInfo}</span>
            </div>
          )}

          {submitError && (
            <p className="text-xs font-semibold text-rose-600 bg-rose-50 px-3 py-2 rounded-xl">
              {submitError}
            </p>
          )}

          <div className="pt-1 flex justify-end gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-zinc-500 text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="px-5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 disabled:bg-zinc-200 disabled:text-zinc-400 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// --- Booking Detail Modal ---
const BookingDetailModal: React.FC<{
  booking: EquipmentBooking;
  equipment?: Equipment;
  onDelete: () => void;
  onClose: () => void;
}> = ({ booking, equipment, onDelete, onClose }) => (
  <div className="fixed inset-0 z-50 bg-zinc-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
    <div className="bg-white w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden">
      <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between">
        <div className="min-w-0">
          <h3 className="font-extrabold text-zinc-950 text-sm truncate">
            {equipment?.name ?? 'Alat'}
          </h3>
          <p className="text-[11px] text-zinc-400 truncate">{equipment?.ownerName ?? '-'}</p>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-xl text-zinc-400 hover:bg-zinc-100 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-5 space-y-3.5">
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="p-3 rounded-2xl bg-zinc-50">
            <p className="text-[10px] font-bold text-zinc-400 uppercase">Pemesan</p>
            <p className="font-bold text-zinc-900 mt-0.5">{booking.bookerName}</p>
          </div>
          <div className="p-3 rounded-2xl bg-zinc-50">
            <p className="text-[10px] font-bold text-zinc-400 uppercase">Keperluan</p>
            <p className="font-bold text-zinc-900 mt-0.5">{booking.purpose}</p>
          </div>
          <div className="p-3 rounded-2xl bg-zinc-50">
            <p className="text-[10px] font-bold text-zinc-400 uppercase">Mulai</p>
            <p className="font-bold text-zinc-900 mt-0.5">{formatDateTimeId(booking.startAt)}</p>
          </div>
          <div className="p-3 rounded-2xl bg-zinc-50">
            <p className="text-[10px] font-bold text-zinc-400 uppercase">Selesai</p>
            <p className="font-bold text-zinc-900 mt-0.5">{formatDateTimeId(booking.endAt)}</p>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Batalkan booking ini?')) onDelete();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Batalkan
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-zinc-950 text-white text-xs font-bold cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  </div>
);
