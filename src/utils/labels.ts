import { hasDateTime, parseDateTime } from './dateTime';
import {
  EquipmentCategory,
  EquipmentStatus,
  LinkKind,
  LoanStatus,
  Subdivision,
} from '../types';

export const SUBDIVISIONS: Subdivision[] = ['DESIGN', 'DEKOR', 'EDITING', 'DOKUM', 'INTERNAL'];

export const SUBDIVISION_META: Record<
  Subdivision,
  { label: string; tone: string }
> = {
  DESIGN: {
    label: 'Design',
    tone: 'tone-violet',
  },
  DEKOR: {
    label: 'Dekor',
    tone: 'tone-amber',
  },
  EDITING: {
    label: 'Editing',
    tone: 'tone-teal',
  },
  INTERNAL: { label: 'Internal', tone: 'tone-neutral' },
  DOKUM: {
    label: 'Dokum',
    tone: 'tone-green',
  },
};

export const LINK_KIND_META: Record<LinkKind, { label: string; tone: string }> = {
  DOCS: { label: 'Docs', tone: 'tone-blue' },
  SHEETS: { label: 'Sheets', tone: 'tone-green' },
  DRIVE: { label: 'Drive', tone: 'tone-amber' },
  FIGMA: { label: 'Figma', tone: 'tone-violet' },
  CANVA: { label: 'Canva', tone: 'tone-teal' },
  OTHER: { label: 'Link', tone: 'tone-neutral' },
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
  { label: string; tone: 'good' | 'warn' }
> = {
  DI_SEKRE: {
    label: 'Di Sekre',
    tone: 'good',
  },
  DIPINJAM: {
    label: 'Dipinjam',
    tone: 'warn',
  },
  DIBOOKING: { label: 'Dibooking', tone: 'warn' },
};

export const LOAN_STATUS_META: Record<LoanStatus, { label: string; tone: 'good' | 'warn' | 'crit' }> = {
  BORROWED: {
    label: 'Dipinjam',
    tone: 'warn',
  },
  RETURNED: {
    label: 'Selesai',
    tone: 'good',
  },
  ISSUE_REPORTED: {
    label: 'Bermasalah',
    tone: 'crit',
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

export function formatDateTimeId(isoStr?: string): string {
  if (!isoStr) return '-';
  const d = parseDateTime(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  const hasTime = hasDateTime(isoStr);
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
  const target = parseDateTime(hasDateTime(dateStr) ? dateStr : `${dateStr}T23:59:59`);
  return target < now;
}

export function getDateTimeLocalOffset(daysOffset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}
