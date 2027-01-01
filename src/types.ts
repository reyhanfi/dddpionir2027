export type Subdivision = 'DESIGN' | 'DEKOR' | 'EDITING' | 'DOKUM' | 'INTERNAL';
export type LinkSection = 'JUNDAN' | 'UMUM' | 'ALL_DDD' | Subdivision;
export type LinkKind = 'DOCS' | 'SHEETS' | 'DRIVE' | 'FIGMA' | 'CANVA' | 'OTHER';

export interface HubLink {
  id: string;
  section: LinkSection;
  title: string;
  url: string;
  kind: LinkKind;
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

export type EquipmentStatus = 'DI_SEKRE' | 'DIBOOKING' | 'DIPINJAM';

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
  borrowerId?: string;
  bookingId?: string;
  status: LoanStatus;
  pickedUpAt: string;
  dueReturnAt: string;
  returnedAt?: string;
  pickupConditionNote?: string;
  pickupPhotoUrl: string;
  returnConditionNote?: string;
  returnPhotoUrl?: string;
}

export interface EquipmentBooking {
  id: string;
  equipmentId: string;
  bookerName: string;
  bookerId?: string;
  status?: 'RESERVED' | 'COLLECTED' | 'CANCELLED';
  purpose: string;
  startAt: string; // YYYY-MM-DDTHH:mm
  endAt: string;   // YYYY-MM-DDTHH:mm
  createdAt: string;
}

export type RouteView =
  | { page: 'HOME' }
  | { page: 'LINKS'; section: LinkSection }
  | { page: 'EQUIPMENT_LIST' }
  | { page: 'EQUIPMENT_DETAIL'; equipmentId: string; pickupBookingId?: string; returnLoanId?: string }
  | { page: 'EQUIPMENT_BOOKING'; preselectEquipmentId?: string }
  | { page: 'LOAN_HISTORY'; filterEquipmentId?: string }
  | { page: 'MY_ACTIVITY' }
  | { page: 'FACE_GALLERY' };
