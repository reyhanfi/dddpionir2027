import {
  EquipmentCategory,
  EquipmentStatus,
  LinkKind,
  LinkSource,
  LinkStatus,
  LoanStatus,
  Subdivision,
} from '../types';

export const SUBDIVISIONS: Subdivision[] = ['DESIGN', 'DEKOR', 'EDITING', 'DOKUM'];

export const SUBDIVISION_META: Record<
  Subdivision,
  { label: string; iconBg: string; badge: string; softGradient: string }
> = {
  DESIGN: {
    label: 'Design',
    iconBg: 'bg-fuchsia-500/12 text-fuchsia-600',
    badge: 'bg-fuchsia-500/10 text-fuchsia-700',
    softGradient: 'from-fuchsia-500/10 via-white to-white',
  },
  DEKOR: {
    label: 'Dekor',
    iconBg: 'bg-amber-500/14 text-amber-600',
    badge: 'bg-amber-500/12 text-amber-800',
    softGradient: 'from-amber-500/10 via-white to-white',
  },
  EDITING: {
    label: 'Editing',
    iconBg: 'bg-cyan-500/12 text-cyan-600',
    badge: 'bg-cyan-500/10 text-cyan-700',
    softGradient: 'from-cyan-500/10 via-white to-white',
  },
  DOKUM: {
    label: 'Dokum',
    iconBg: 'bg-emerald-500/12 text-emerald-600',
    badge: 'bg-emerald-500/10 text-emerald-700',
    softGradient: 'from-emerald-500/10 via-white to-white',
  },
};

export const LINK_SOURCE_META: Record<LinkSource, { label: string; badge: string }> = {
  INTERNAL: { label: 'DDD', badge: 'bg-zinc-100 text-zinc-600' },
  ACARA: { label: 'Acara', badge: 'bg-rose-500/10 text-rose-700' },
  HUMPUB: { label: 'Humpub', badge: 'bg-sky-500/10 text-sky-700' },
  MATERI: { label: 'Materi', badge: 'bg-indigo-500/10 text-indigo-700' },
};

export const LINK_KIND_META: Record<LinkKind, { label: string; iconBg: string }> = {
  DOCS: { label: 'Docs', iconBg: 'bg-blue-500/12 text-blue-600' },
  SHEETS: { label: 'Sheets', iconBg: 'bg-emerald-500/12 text-emerald-600' },
  DRIVE: { label: 'Drive', iconBg: 'bg-amber-500/15 text-amber-700' },
  FIGMA: { label: 'Figma', iconBg: 'bg-violet-500/12 text-violet-600' },
  CANVA: { label: 'Canva', iconBg: 'bg-cyan-500/12 text-cyan-600' },
  OTHER: { label: 'Link', iconBg: 'bg-zinc-100 text-zinc-600' },
};

export const LINK_STATUS_ORDER: LinkStatus[] = ['BARU', 'PROSES', 'REVISI', 'SELESAI', 'INFO'];

export const LINK_STATUS_META: Record<LinkStatus, { label: string; badge: string; dot: string }> = {
  INFO: {
    label: 'Info',
    badge: 'bg-zinc-100 text-zinc-600 ring-1 ring-inset ring-zinc-200',
    dot: 'bg-zinc-400',
  },
  BARU: {
    label: 'Baru',
    badge: 'bg-indigo-500/10 text-indigo-700 ring-1 ring-inset ring-indigo-500/20',
    dot: 'bg-indigo-500',
  },
  PROSES: {
    label: 'Proses',
    badge: 'bg-blue-500/10 text-blue-700 ring-1 ring-inset ring-blue-500/20',
    dot: 'bg-blue-500',
  },
  REVISI: {
    label: 'Revisi',
    badge: 'bg-rose-500/10 text-rose-700 ring-1 ring-inset ring-rose-500/20',
    dot: 'bg-rose-500',
  },
  SELESAI: {
    label: 'Selesai',
    badge: 'bg-emerald-500/10 text-emerald-700 ring-1 ring-inset ring-emerald-500/20',
    dot: 'bg-emerald-500',
  },
};

export const EQUIPMENT_CATEGORY_LABEL: Record<EquipmentCategory, string> = {
  CAMERA: 'Kamera',
  LENS: 'Lensa',
  TRIPOD: 'Tripod',
  LIGHTING: 'Lighting',
  AUDIO: 'Audio',
  BATTERY_MEMORY: 'Baterai / SD',
  OTHER: 'Lainnya',
};

export const EQUIPMENT_STATUS_META: Record<
  EquipmentStatus,
  { label: string; badge: string; dot: string }
> = {
  DI_SEKRE: {
    label: 'Di Sekre',
    badge: 'bg-emerald-500/12 text-emerald-700 ring-1 ring-inset ring-emerald-500/20',
    dot: 'bg-emerald-500',
  },
  DIPINJAM: {
    label: 'Dipinjam',
    badge: 'bg-amber-500/14 text-amber-800 ring-1 ring-inset ring-amber-500/25',
    dot: 'bg-amber-500',
  },
};

export const LOAN_STATUS_META: Record<LoanStatus, { label: string; badge: string; dot: string }> = {
  BORROWED: {
    label: 'Dipinjam',
    badge: 'bg-amber-500/14 text-amber-800 ring-1 ring-inset ring-amber-500/25',
    dot: 'bg-amber-500',
  },
  RETURNED: {
    label: 'Selesai',
    badge: 'bg-emerald-500/12 text-emerald-700 ring-1 ring-inset ring-emerald-500/20',
    dot: 'bg-emerald-500',
  },
  ISSUE_REPORTED: {
    label: 'Bermasalah',
    badge: 'bg-rose-500/10 text-rose-700 ring-1 ring-inset ring-rose-500/20',
    dot: 'bg-rose-500',
  },
};

export function detectLinkKind(url: string): LinkKind {
  const u = url.toLowerCase();
  if (u.includes('docs.google.com/document')) return 'DOCS';
  if (u.includes('docs.google.com/spreadsheets')) return 'SHEETS';
  if (u.includes('drive.google.com')) return 'DRIVE';
  if (u.includes('figma.com')) return 'FIGMA';
  if (u.includes('canva.com')) return 'CANVA';
  return 'OTHER';
}

export function getNextStatus(current: LinkStatus): LinkStatus {
  const idx = LINK_STATUS_ORDER.indexOf(current);
  return LINK_STATUS_ORDER[(idx + 1) % LINK_STATUS_ORDER.length];
}

export function formatDateId(dateStr?: string): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

export function formatDateTimeId(isoStr?: string): string {
  if (!isoStr) return '-';
  const d = new Date(isoStr.includes('T') ? isoStr : `${isoStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoStr;
  const hasTime = isoStr.includes('T');
  return hasTime
    ? d.toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

export function isOverdueDate(dateStr: string): boolean {
  const now = new Date();
  const target = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T23:59:59`);
  return target < now;
}

export function getTodayDateTimeLocal(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(
    now.getHours()
  )}:${pad(now.getMinutes())}`;
}
