export type Subdivision = 'DESIGN' | 'DEKOR' | 'EDITING' | 'DOKUM';
export type LinkSource = 'INTERNAL' | 'ACARA' | 'HUMPUB' | 'MATERI';
export type LinkKind = 'DOCS' | 'SHEETS' | 'DRIVE' | 'FIGMA' | 'CANVA' | 'OTHER';
export type LinkStatus = 'INFO' | 'BARU' | 'PROSES' | 'REVISI' | 'SELESAI';

export interface HubLink {
  id: string;
  section: 'UMUM' | Subdivision;
  title: string;
  url: string;
  kind: LinkKind;
  source: LinkSource;
  status: LinkStatus;
  dueLabel?: string;
  createdAt: string;
}

export type EquipmentCategory =
  | 'CAMERA'
  | 'LENS'
  | 'TRIPOD'
  | 'LIGHTING'
  | 'AUDIO'
  | 'BATTERY_MEMORY'
  | 'OTHER';

export type EquipmentStatus = 'DI_SEKRE' | 'DIPINJAM';

export interface Equipment {
  id: string;
  name: string;
  category: EquipmentCategory;
  ownerName: string;
  ownerContact?: string;
  accessoriesList?: string;
  createdAt: string;
}

export type LoanStatus = 'BORROWED' | 'RETURNED' | 'ISSUE_REPORTED';

export interface EquipmentLoan {
  id: string;
  equipmentId: string;
  borrowerName: string;
  status: LoanStatus;
  pickedUpAt: string; // YYYY-MM-DDTHH:mm or ISO
  dueReturnAt: string; // YYYY-MM-DDTHH:mm or YYYY-MM-DD
  returnedAt?: string;
  pickupConditionNote?: string;
  pickupPhotoUrl: string;
  returnConditionNote?: string;
  returnPhotoUrl?: string;
}

export type RouteView =
  | { page: 'HOME' }
  | { page: 'LINKS'; section: 'UMUM' | Subdivision }
  | { page: 'EQUIPMENT_LIST' }
  | { page: 'EQUIPMENT_DETAIL'; equipmentId: string }
  | { page: 'LOAN_HISTORY'; filterEquipmentId?: string };
