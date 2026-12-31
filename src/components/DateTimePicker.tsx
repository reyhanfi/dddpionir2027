import { useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, X } from 'lucide-react';
import { Select } from './Select';
import { useModalMotion } from './useModalMotion';

const pad = (value: number) => String(value).padStart(2, '0');
const keyOf = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const parse = (value: string) => {
  const result = new Date(`${value.slice(0, 10)}T12:00:00`);
  return Number.isNaN(result.getTime()) ? new Date() : result;
};
interface Props { value: string; onChange: (value: string) => void; mode?: 'date' | 'datetime-local'; label: string; min?: string; max?: string; disabled?: boolean; required?: boolean; className?: string }

export function DateTimePicker({ value, onChange, mode = 'datetime-local', label, min, max, disabled, required, className = '' }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [month, setMonth] = useState(() => { const date = parse(value); return new Date(date.getFullYear(), date.getMonth(), 1); });
  const focusDay = useRef('');
  const motion = useModalMotion(() => setOpen(false), { open });
  const today = keyOf(new Date());
  const dateKey = draft.slice(0, 10) || today;
  const time = draft.split('T')[1] || '08:00';
  const [hour, minute] = time.split(':');
  const timeEnabled = mode === 'datetime-local';
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const days = Array.from({ length: 42 }, (_, index) => new Date(first.getFullYear(), first.getMonth(), 1 - offset + index));
  const outOfRange = (key: string) => Boolean((min && key < min.slice(0, 10)) || (max && key > max.slice(0, 10)));
  const applyDisabled = !draft || Boolean((min && draft < min) || (max && draft > max));
  const choose = (key: string) => {
    if (outOfRange(key)) return;
    setDraft(timeEnabled ? `${key}T${time}` : key);
    if (!timeEnabled) { onChange(key); motion.complete(); }
  };
  const moveMonth = (offset: number) => setMonth(date => new Date(date.getFullYear(), date.getMonth() + offset, 1));
  const display = value ? parse(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) + (timeEnabled ? ` · ${value.split('T')[1]?.slice(0, 5) || '08:00'}` : '') : 'Pilih tanggal';
  return <>
    <button type="button" className={`date-picker-trigger ${className}`} aria-label={`${label}: ${display}${required ? ', wajib diisi' : ''}`} aria-haspopup="dialog" aria-expanded={open} disabled={disabled} onClick={() => {
      const initial = value || (timeEnabled ? `${today}T08:00` : today);
      setDraft(initial); const date = parse(initial); setMonth(new Date(date.getFullYear(), date.getMonth(), 1)); setOpen(true);
    }}><CalendarDays size={17} aria-hidden="true" /><span>{display}</span></button>
    {open && <dialog {...motion.dialogProps} className="daily-dialog animated-modal calendar-dialog" aria-label={label}>
      <div className="game-title-row"><h2>{label}</h2><button type="button" className="icon-btn" aria-label="Tutup pemilih tanggal" onClick={motion.close}><X size={19} /></button></div>
      <div className="calendar-month"><button type="button" className="icon-btn" aria-label="Bulan sebelumnya" onClick={() => moveMonth(-1)}><ChevronLeft size={19} /></button><span aria-live="polite">{month.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</span><button type="button" className="icon-btn" aria-label="Bulan berikutnya" onClick={() => moveMonth(1)}><ChevronRight size={19} /></button></div>
      <div className="calendar-weekdays" aria-hidden="true">{['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(day => <span key={day}>{day}</span>)}</div>
      <div className="calendar-days" aria-label="Pilih hari">{days.map(day => {
        const key = keyOf(day);
        return <button type="button" key={key} data-day={key} data-selected={key === dateKey || undefined} data-today={key === today || undefined} data-muted={day.getMonth() !== month.getMonth() || undefined} aria-pressed={key === dateKey} aria-current={key === today ? 'date' : undefined} aria-label={day.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} disabled={outOfRange(key)} onClick={() => choose(key)} onKeyDown={event => {
          const offset = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 } as Record<string, number>)[event.key];
          if (offset === undefined) return;
          event.preventDefault(); const next = new Date(day); next.setDate(next.getDate() + offset);
          if (outOfRange(keyOf(next))) return;
          focusDay.current = keyOf(next);
          setMonth(new Date(next.getFullYear(), next.getMonth(), 1));
          requestAnimationFrame(() => motion.dialogProps.ref.current?.querySelector<HTMLButtonElement>(`[data-day="${focusDay.current}"]`)?.focus());
        }}>{day.getDate()}</button>;
      })}</div>
      {timeEnabled && <div className="calendar-time"><span><Clock3 size={16} />Jam</span><Select value={hour} onChange={value => setDraft(`${dateKey}T${value}:${minute}`)} ariaLabel="Jam" options={Array.from({ length: 24 }, (_, hour) => ({ value: pad(hour), label: pad(hour) }))} /><b>:</b><Select value={minute} onChange={value => setDraft(`${dateKey}T${hour}:${value}`)} ariaLabel="Menit" options={Array.from({ length: 60 }, (_, minute) => ({ value: pad(minute), label: pad(minute) }))} /></div>}
      <div className="calendar-actions"><button type="button" className="btn btn-secondary" disabled={outOfRange(today)} onClick={() => { const date = new Date(); setMonth(new Date(date.getFullYear(), date.getMonth(), 1)); choose(today); }}>Hari ini</button>{timeEnabled && <button type="button" className="btn btn-primary" disabled={applyDisabled} onClick={() => { onChange(draft); motion.complete(); }}>Terapkan</button>}</div>
    </dialog>}
  </>;
}
