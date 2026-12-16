import { Equipment, EquipmentLoan, HubLink } from '../types';

function createSamplePhotoSvg(title: string, subtitle: string, accent: string, tag: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420" viewBox="0 0 640 420">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#09090b"/>
        <stop offset="100%" stop-color="#18181b"/>
      </linearGradient>
    </defs>
    <rect width="640" height="420" fill="url(#bg)"/>
    <rect x="28" y="28" width="584" height="364" rx="18" fill="none" stroke="${accent}" stroke-width="2" stroke-dasharray="8 6" opacity="0.7"/>
    <circle cx="320" cy="175" r="56" fill="#09090b" stroke="${accent}" stroke-width="4"/>
    <circle cx="320" cy="175" r="24" fill="${accent}" opacity="0.35"/>
    <rect x="235" y="128" width="170" height="96" rx="14" fill="none" stroke="#a1a1aa" stroke-width="2.5"/>
    <rect x="44" y="44" width="160" height="30" rx="8" fill="${accent}"/>
    <text x="124" y="64" font-family="sans-serif" font-size="13" font-weight="700" fill="#ffffff" text-anchor="middle">${tag}</text>
    <text x="320" y="278" font-family="sans-serif" font-size="22" font-weight="700" fill="#fafafa" text-anchor="middle">${title}</text>
    <text x="320" y="308" font-family="sans-serif" font-size="14" fill="#d4d4d8" text-anchor="middle">${subtitle}</text>
    <text x="320" y="365" font-family="monospace" font-size="12" fill="#71717a" text-anchor="middle">Sample Foto — Unggah/Ambil Foto Asli via HP</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const SEED_LINKS: HubLink[] = [
  {
    id: 'lnk-u1',
    section: 'UMUM',
    title: 'Master Tracker & Agenda DDD',
    url: 'https://docs.google.com/spreadsheets/d/ddd-master-tracker-2026',
    kind: 'SHEETS',
    source: 'INTERNAL',
    status: 'INFO',
    dueLabel: 'Update Harian',
    createdAt: '2026-12-10T09:00:00+07:00',
  },
  {
    id: 'lnk-u2',
    section: 'UMUM',
    title: 'Folder Utama Google Drive DDD',
    url: 'https://drive.google.com/drive/folders/techfest-2026-ddd',
    kind: 'DRIVE',
    source: 'INTERNAL',
    status: 'INFO',
    createdAt: '2026-12-10T09:05:00+07:00',
  },
  // DESIGN
  {
    id: 'lnk-des1',
    section: 'DESIGN',
    title: 'Brief Poster & Feed Opreg',
    url: 'https://docs.google.com/document/d/brief-poster-opreg',
    kind: 'DOCS',
    source: 'HUMPUB',
    status: 'PROSES',
    dueLabel: '20 Des',
    createdAt: '2026-12-14T10:00:00+07:00',
  },
  {
    id: 'lnk-des2',
    section: 'DESIGN',
    title: 'PPT Pembicara & Sertifikat',
    url: 'https://www.figma.com/file/techfest-ppt-sertifikat',
    kind: 'FIGMA',
    source: 'MATERI',
    status: 'SELESAI',
    dueLabel: '19 Des',
    createdAt: '2026-12-12T11:00:00+07:00',
  },
  {
    id: 'lnk-des3',
    section: 'DESIGN',
    title: 'Sheet Daftar Asset Cetak',
    url: 'https://docs.google.com/spreadsheets/d/list-cetak-design',
    kind: 'SHEETS',
    source: 'INTERNAL',
    status: 'INFO',
    createdAt: '2026-12-13T15:00:00+07:00',
  },
  // DEKOR
  {
    id: 'lnk-dek1',
    section: 'DEKOR',
    title: 'Brief Backdrop & Photobooth',
    url: 'https://docs.google.com/document/d/brief-dekor-panggung',
    kind: 'DOCS',
    source: 'ACARA',
    status: 'BARU',
    dueLabel: '23 Des',
    createdAt: '2026-12-15T14:00:00+07:00',
  },
  {
    id: 'lnk-dek2',
    section: 'DEKOR',
    title: 'Sheet RAB Properti Dekor',
    url: 'https://docs.google.com/spreadsheets/d/rab-dekor-venue',
    kind: 'SHEETS',
    source: 'INTERNAL',
    status: 'PROSES',
    dueLabel: '21 Des',
    createdAt: '2026-12-14T16:00:00+07:00',
  },
  // EDITING
  {
    id: 'lnk-edi1',
    section: 'EDITING',
    title: 'Brief Reels Teaser Opreg',
    url: 'https://docs.google.com/document/d/brief-reels-teaser',
    kind: 'DOCS',
    source: 'HUMPUB',
    status: 'REVISI',
    dueLabel: '20 Des',
    createdAt: '2026-12-14T13:00:00+07:00',
  },
  {
    id: 'lnk-edi2',
    section: 'EDITING',
    title: 'Drive Raw Footage & Bumper',
    url: 'https://drive.google.com/drive/folders/raw-footage-editing',
    kind: 'DRIVE',
    source: 'INTERNAL',
    status: 'INFO',
    createdAt: '2026-12-13T10:00:00+07:00',
  },
  // DOKUM
  {
    id: 'lnk-dok1',
    section: 'DOKUM',
    title: 'Brief & Shotlist TM Peserta',
    url: 'https://docs.google.com/document/d/shotlist-tm-acara',
    kind: 'DOCS',
    source: 'ACARA',
    status: 'BARU',
    dueLabel: '18 Des',
    createdAt: '2026-12-15T08:00:00+07:00',
  },
  {
    id: 'lnk-dok2',
    section: 'DOKUM',
    title: 'Sheet Jadwal Shift Liputan',
    url: 'https://docs.google.com/spreadsheets/d/shift-liputan-dokum',
    kind: 'SHEETS',
    source: 'INTERNAL',
    status: 'PROSES',
    createdAt: '2026-12-15T09:00:00+07:00',
  },
];

export const SEED_EQUIPMENT: Equipment[] = [
  {
    id: 'eq-001',
    name: 'Sony A7 III + Lensa 28-70mm',
    category: 'CAMERA',
    ownerName: 'Kak Farhan (UKM Foto)',
    ownerContact: '0812-3456-7890',
    accessoriesList: 'Body, lensa 28-70mm, 2 baterai, charger, SD 64GB, tas',
    createdAt: '2026-12-15T10:00:00+07:00',
  },
  {
    id: 'eq-002',
    name: 'Lensa Sigma 35mm f/1.4',
    category: 'LENS',
    ownerName: 'Naufal (Acara)',
    ownerContact: '0857-9911-2233',
    accessoriesList: 'Lensa 35mm, hood, tutup depan-belakang, pouch',
    createdAt: '2026-12-10T09:00:00+07:00',
  },
  {
    id: 'eq-003',
    name: 'Tripod Beike Q999H',
    category: 'TRIPOD',
    ownerName: 'Inventaris Panitia',
    accessoriesList: 'Tripod, ballhead, plate, sarung',
    createdAt: '2026-12-08T13:00:00+07:00',
  },
  {
    id: 'eq-004',
    name: 'DJI Mic Mini Wireless',
    category: 'AUDIO',
    ownerName: 'Reyhan (Dokum)',
    ownerContact: '0813-7788-9900',
    accessoriesList: '2 TX, 1 RX, charging case, 2 deadcat',
    createdAt: '2026-12-11T15:00:00+07:00',
  },
];

export const SEED_LOANS: EquipmentLoan[] = [
  {
    id: 'ln-001',
    equipmentId: 'eq-001',
    borrowerName: 'Reyhan',
    status: 'BORROWED',
    pickedUpAt: '2026-12-15T10:15',
    dueReturnAt: '2026-12-19T18:00',
    pickupConditionNote: 'Body mulus, lensa bersih, 2 baterai + SD 64GB lengkap.',
    pickupPhotoUrl: createSamplePhotoSvg(
      'Sony A7 III — Ambil',
      'Kondisi Awal: Mulus, 2 Baterai + Tas',
      '#f59e0b',
      'FOTO AMBIL'
    ),
  },
  {
    id: 'ln-002',
    equipmentId: 'eq-002',
    borrowerName: 'Tiara',
    status: 'RETURNED',
    pickedUpAt: '2026-12-10T09:15',
    dueReturnAt: '2026-12-13T17:00',
    returnedAt: '2026-12-12T17:40',
    pickupConditionNote: 'Lensa bersih, tutup & hood lengkap.',
    pickupPhotoUrl: createSamplePhotoSvg(
      'Sigma 35mm — Ambil',
      'Kondisi Awal: Kaca Bersih',
      '#06b6d4',
      'FOTO AMBIL'
    ),
    returnConditionNote: 'Sudah dikembalikan lengkap ke sekre.',
    returnPhotoUrl: createSamplePhotoSvg(
      'Sigma 35mm — Kembali',
      'Kondisi Akhir: Baik & Lengkap',
      '#10b981',
      'FOTO KEMBALI'
    ),
  },
];
