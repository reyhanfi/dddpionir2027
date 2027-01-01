export interface CalendarRangeEvent { id: string; startAt: string; endAt: string }
export interface CalendarSegment<T> {
  event: T;
  startCol: number;
  endCol: number;
  lane: number;
  startsHere: boolean;
  endsHere: boolean;
}

function parse(value: string): Date {
  return new Date(value.includes('T') ? value : `${value}T00:00:00`);
}

export function overlapsCalendarDay(startAt: string, endAt: string, day: Date): boolean {
  const start = parse(startAt).getTime();
  const end = parse(endAt).getTime();
  const next = new Date(day);
  next.setDate(next.getDate() + 1);
  return Number.isFinite(start) && Number.isFinite(end) && end > start
    && start < next.getTime() && end > day.getTime();
}

export function layoutBookingWeek<T extends CalendarRangeEvent>(week: (Date | null)[], events: T[], maxLanes = 3) {
  const candidates: Omit<CalendarSegment<T>, 'lane'>[] = [];
  for (const event of events) {
    const columns = week.flatMap((day, col) => day && overlapsCalendarDay(event.startAt, event.endAt, day) ? [col] : []);
    if (!columns.length) continue;
    const startCol = columns[0];
    const endCol = columns[columns.length - 1];
    const next = new Date(week[endCol]!);
    next.setDate(next.getDate() + 1);
    candidates.push({ event, startCol, endCol,
      startsHere: parse(event.startAt).getTime() >= week[startCol]!.getTime(),
      endsHere: parse(event.endAt).getTime() <= next.getTime() });
  }
  candidates.sort((a, b) => a.startCol - b.startCol
    || (b.endCol - b.startCol) - (a.endCol - a.startCol)
    || parse(a.event.startAt).getTime() - parse(b.event.startAt).getTime()
    || a.event.id.localeCompare(b.event.id));
  const laneEnds: number[] = [];
  const spans: CalendarSegment<T>[] = [];
  const hiddenByDay = Array(7).fill(0) as number[];
  for (const candidate of candidates) {
    let lane = laneEnds.findIndex(end => end < candidate.startCol);
    if (lane < 0) lane = laneEnds.length;
    laneEnds[lane] = candidate.endCol;
    if (lane < maxLanes) spans.push({ ...candidate, lane });
    else for (let col = candidate.startCol; col <= candidate.endCol; col++) hiddenByDay[col]++;
  }
  return { spans, laneCount: Math.min(laneEnds.length, maxLanes), hiddenByDay };
}

export function formatBookingRange(startAt: string, endAt: string): string {
  const start = parse(startAt);
  const end = parse(endAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 'Jadwal belum valid';
  const date = (value: Date) => value.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  const time = (value: Date) => value.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  return start.toDateString() === end.toDateString()
    ? `${date(start)}, ${time(start)}–${time(end)}`
    : `${date(start)}, ${time(start)} → ${date(end)}, ${time(end)}`;
}
