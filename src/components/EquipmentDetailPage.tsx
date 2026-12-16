import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronRight,
  History,
  Package,
  Phone,
  RotateCcw,
  ShieldAlert,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { Equipment, EquipmentLoan } from '../types';
import { compressImageFile } from '../utils/imageCompress';
import {
  EQUIPMENT_CATEGORY_LABEL,
  EQUIPMENT_STATUS_META,
  formatDateTimeId,
  getTodayDateTimeLocal,
  isOverdueDate,
} from '../utils/labels';
import { EquipmentCategoryIcon } from './DomainIcons';

interface EquipmentDetailPageProps {
  store: AppStore;
  equipmentId: string;
  onBack: () => void;
  onOpenEquipmentHistory: (equipmentId: string) => void;
}

export const EquipmentDetailPage: React.FC<EquipmentDetailPageProps> = ({
  store,
  equipmentId,
  onBack,
  onOpenEquipmentHistory,
}) => {
  const equipment = store.equipment.find((e) => e.id === equipmentId);
  const [showBorrowModal, setShowBorrowModal] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null);

  if (!equipment) {
    return (
      <div className="space-y-4">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-bold text-zinc-700 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          List Alat
        </button>
        <div className="card-modern rounded-2xl p-8 text-center text-xs font-bold text-zinc-500">
          Alat tidak ditemukan.
        </div>
      </div>
    );
  }

  const activeLoan = store.getEquipmentActiveLoan(equipment.id);
  const status = activeLoan ? 'DIPINJAM' : 'DI_SEKRE';
  const statusMeta = EQUIPMENT_STATUS_META[status];
  const historyCount = store.loans.filter((l) => l.equipmentId === equipment.id).length;
  const overdue = activeLoan ? isOverdueDate(activeLoan.dueReturnAt) : false;

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-200/80 text-xs font-bold text-zinc-700 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          List Alat
        </button>

        <span
          className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full ${statusMeta.badge}`}
        >
          <span className={`w-2 h-2 rounded-full ${statusMeta.dot}`} />
          {statusMeta.label}
        </span>
      </div>

      {/* Equipment Summary Card */}
      <div className="card-modern rounded-3xl p-5 space-y-4">
        <div className="flex items-center gap-3.5">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
              status === 'DI_SEKRE'
                ? 'bg-emerald-500/12 text-emerald-600'
                : 'bg-amber-500/14 text-amber-600'
            }`}
          >
            <EquipmentCategoryIcon cat={equipment.category} className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <span className="text-[11px] font-bold text-zinc-400">
              {EQUIPMENT_CATEGORY_LABEL[equipment.category]}
            </span>
            <h2 className="text-lg font-extrabold text-zinc-950 leading-tight">
              {equipment.name}
            </h2>
          </div>
        </div>

        <div className="space-y-2 pt-3 border-t border-zinc-100 text-xs text-zinc-600">
          <div className="flex items-center gap-2">
            <UserIcon className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <span>
              Pemilik: <strong className="text-zinc-900">{equipment.ownerName}</strong>
            </span>
          </div>
          {equipment.ownerContact && (
            <div className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span>{equipment.ownerContact}</span>
            </div>
          )}
          {equipment.accessoriesList && (
            <div className="flex items-start gap-2">
              <Package className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
              <span>{equipment.accessoriesList}</span>
            </div>
          )}
        </div>
      </div>

      {/* Active Loan Info (only if currently DIPINJAM) */}
      {activeLoan && (
        <div className="card-modern rounded-3xl p-4 space-y-3 border-amber-200/80">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-zinc-900">Info Peminjaman Aktif</span>
            {overdue && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-600 text-white">
                Terlambat
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-2xl bg-zinc-50">
              <p className="text-[10px] font-bold text-zinc-400 uppercase">Peminjam</p>
              <p className="font-bold text-zinc-900 mt-0.5">{activeLoan.borrowerName}</p>
            </div>
            <div className="p-3 rounded-2xl bg-zinc-50">
              <p className="text-[10px] font-bold text-zinc-400 uppercase">Diambil</p>
              <p className="font-bold text-zinc-900 mt-0.5">
                {formatDateTimeId(activeLoan.pickedUpAt)}
              </p>
            </div>
            <div className="col-span-2 p-3 rounded-2xl bg-zinc-50 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold text-zinc-400 uppercase">Rencana Kembali</p>
                <p
                  className={`font-bold mt-0.5 ${
                    overdue ? 'text-rose-600' : 'text-zinc-900'
                  }`}
                >
                  {formatDateTimeId(activeLoan.dueReturnAt)}
                </p>
              </div>
              <Calendar className="w-4 h-4 text-zinc-400" />
            </div>
          </div>

          {/* Pickup Photo Preview */}
          <button
            type="button"
            onClick={() => setZoomPhoto(activeLoan.pickupPhotoUrl)}
            className="w-full relative rounded-2xl overflow-hidden border border-zinc-200 h-40 bg-zinc-950 cursor-pointer group"
          >
            <img
              src={activeLoan.pickupPhotoUrl}
              alt="Foto Pengambilan"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
            />
            <span className="absolute bottom-2 left-2 px-2.5 py-1 rounded-lg bg-zinc-950/80 text-white text-[11px] font-bold">
              Foto Pengambilan · Ketuk perbesar
            </span>
          </button>

          {activeLoan.pickupConditionNote && (
            <p className="text-xs text-zinc-500 bg-zinc-50 px-3 py-2 rounded-xl">
              {activeLoan.pickupConditionNote}
            </p>
          )}
        </div>
      )}

      {/* Primary Action Button */}
      {status === 'DI_SEKRE' ? (
        <button
          onClick={() => setShowBorrowModal(true)}
          className="w-full py-3.5 px-5 rounded-2xl bg-zinc-950 hover:bg-zinc-800 text-white font-bold text-sm shadow-md shadow-zinc-900/10 inline-flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer"
        >
          <Camera className="w-4 h-4 text-emerald-400" />
          Pinjam Alat Ini
        </button>
      ) : (
        <button
          onClick={() => setShowReturnModal(true)}
          className="w-full py-3.5 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-600/20 inline-flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          Kembalikan Alat (Wajib Foto)
        </button>
      )}

      {/* Branch Button: History for this specific equipment */}
      <button
        onClick={() => onOpenEquipmentHistory(equipment.id)}
        className="w-full card-modern rounded-2xl p-3.5 flex items-center justify-between text-left group cursor-pointer"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center">
            <History className="w-4 h-4" />
          </div>
          <div>
            <p className="text-sm font-bold text-zinc-900">Riwayat Alat Ini</p>
            <p className="text-[11px] text-zinc-400">{historyCount} catatan peminjaman</p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-zinc-300 group-hover:text-zinc-600" />
      </button>

      {/* Modals */}
      {showBorrowModal && (
        <BorrowFormModal
          store={store}
          equipment={equipment}
          onClose={() => setShowBorrowModal(false)}
        />
      )}

      {showReturnModal && activeLoan && (
        <ReturnFormModal
          store={store}
          equipment={equipment}
          loan={activeLoan}
          onClose={() => setShowReturnModal(false)}
        />
      )}

      {zoomPhoto && (
        <div
          onClick={() => setZoomPhoto(null)}
          className="fixed inset-0 z-50 bg-zinc-950/85 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
        >
          <img
            src={zoomPhoto}
            alt="Zoom Foto"
            className="max-w-full max-h-[85vh] rounded-2xl object-contain"
          />
        </div>
      )}
    </div>
  );
};

// --- Mandatory Photo Capture ---
const MandatoryPhotoCapture: React.FC<{
  label: string;
  photoUrl: string;
  onPhotoReady: (dataUrl: string) => void;
  onClear: () => void;
}> = ({ label, photoUrl, onPhotoReady, onClear }) => {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [compressing, setCompressing] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    try {
      const compressed = await compressImageFile(file);
      onPhotoReady(compressed);
    } catch {
      alert('Gagal memproses foto.');
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold text-zinc-800">{label} *</label>
        {!photoUrl && <span className="text-[11px] font-bold text-rose-600">Wajib foto</span>}
      </div>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFile}
        className="hidden"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFile}
        className="hidden"
      />

      {photoUrl ? (
        <div className="relative rounded-2xl overflow-hidden border-2 border-emerald-400 bg-zinc-950">
          <img src={photoUrl} alt="Preview" className="w-full max-h-48 object-contain" />
          <div className="absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-bold flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            Foto Siap
          </div>
          <button
            type="button"
            onClick={onClear}
            className="absolute top-2 right-2 p-1 rounded-lg bg-zinc-950/80 text-white hover:bg-rose-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border-2 border-dashed border-zinc-200 bg-zinc-50 p-4 text-center space-y-2.5">
          <p className="text-xs font-bold text-zinc-700">
            {compressing ? 'Mengompres foto...' : 'Foto Kondisi Alat Sekarang'}
          </p>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              disabled={compressing}
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              Kamera
            </button>
            <button
              type="button"
              disabled={compressing}
              onClick={() => galleryInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-200 text-zinc-700 text-xs font-bold cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Galeri
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// --- Modal: Borrow Form ---
const BorrowFormModal: React.FC<{
  store: AppStore;
  equipment: Equipment;
  onClose: () => void;
}> = ({ store, equipment, onClose }) => {
  const [borrowerName, setBorrowerName] = useState('');
  const [pickedUpAt, setPickedUpAt] = useState(getTodayDateTimeLocal());
  const [dueReturnAt, setDueReturnAt] = useState('2026-12-20T18:00');
  const [pickupConditionNote, setPickupConditionNote] = useState('');
  const [pickupPhotoUrl, setPickupPhotoUrl] = useState('');

  const canSubmit =
    Boolean(borrowerName.trim()) &&
    Boolean(pickedUpAt) &&
    Boolean(dueReturnAt) &&
    Boolean(pickupPhotoUrl);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    store.borrowEquipment({
      equipmentId: equipment.id,
      borrowerName: borrowerName.trim(),
      pickedUpAt,
      dueReturnAt,
      pickupConditionNote: pickupConditionNote.trim() || undefined,
      pickupPhotoUrl,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between">
          <div>
            <h3 className="font-extrabold text-zinc-950 text-sm">Pinjam Alat</h3>
            <p className="text-[11px] text-zinc-500">{equipment.name}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl text-zinc-400 hover:bg-zinc-100 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">Nama Peminjam *</label>
            <input
              type="text"
              required
              autoFocus
              placeholder="Nama kamu / PIC"
              value={borrowerName}
              onChange={(e) => setBorrowerName(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">Kapan Diambil *</label>
              <input
                type="datetime-local"
                required
                value={pickedUpAt}
                onChange={(e) => setPickedUpAt(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">
                Kapan Dikembalikan *
              </label>
              <input
                type="datetime-local"
                required
                value={dueReturnAt}
                onChange={(e) => setDueReturnAt(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">
              Catatan Kondisi (Opsional)
            </label>
            <input
              type="text"
              placeholder="Mulus, baterai penuh..."
              value={pickupConditionNote}
              onChange={(e) => setPickupConditionNote(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm"
            />
          </div>

          <MandatoryPhotoCapture
            label="Foto Alat saat Diambil"
            photoUrl={pickupPhotoUrl}
            onPhotoReady={setPickupPhotoUrl}
            onClear={() => setPickupPhotoUrl('')}
          />

          <div className="pt-1 flex justify-end gap-2">
            <button
              type="button"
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
              Konfirmasi Pinjam
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// --- Modal: Return Form ---
const ReturnFormModal: React.FC<{
  store: AppStore;
  equipment: Equipment;
  loan: EquipmentLoan;
  onClose: () => void;
}> = ({ store, equipment, loan, onClose }) => {
  const [hasIssue, setHasIssue] = useState(false);
  const [returnConditionNote, setReturnConditionNote] = useState('');
  const [returnPhotoUrl, setReturnPhotoUrl] = useState('');

  const canSubmit = Boolean(returnPhotoUrl);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    store.returnEquipment({
      loanId: loan.id,
      hasIssue,
      returnConditionNote: returnConditionNote.trim() || 'Kembali ke sekre dalam kondisi baik',
      returnPhotoUrl,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between">
          <div>
            <h3 className="font-extrabold text-zinc-950 text-sm">Kembalikan Alat</h3>
            <p className="text-[11px] text-zinc-500">{equipment.name}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-xl text-zinc-400 hover:bg-zinc-100 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setHasIssue(false)}
              className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                !hasIssue
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-700'
                  : 'bg-white border-zinc-200 text-zinc-500'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              Baik
            </button>
            <button
              type="button"
              onClick={() => setHasIssue(true)}
              className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                hasIssue
                  ? 'bg-rose-50 border-rose-500 text-rose-700'
                  : 'bg-white border-zinc-200 text-zinc-500'
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
              Bermasalah
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">
              Catatan Pengembalian (Opsional)
            </label>
            <input
              type="text"
              placeholder="Sudah taruh di sekre / diserahkan ke pemilik..."
              value={returnConditionNote}
              onChange={(e) => setReturnConditionNote(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm"
            />
          </div>

          <MandatoryPhotoCapture
            label="Foto Alat saat Dikembalikan"
            photoUrl={returnPhotoUrl}
            onPhotoReady={setReturnPhotoUrl}
            onClear={() => setReturnPhotoUrl('')}
          />

          <div className="pt-1 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-zinc-500 text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className={`px-5 py-2 rounded-xl text-white text-xs font-bold disabled:bg-zinc-200 disabled:text-zinc-400 disabled:cursor-not-allowed cursor-pointer ${
                hasIssue ? 'bg-rose-600' : 'bg-emerald-600'
              }`}
            >
              Selesai & Taruh di Sekre
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
