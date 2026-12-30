import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CalendarRange,
  Camera,
  CheckCircle2,
  ChevronRight,
  History,
  Package,
  Phone,
  RotateCcw,
  ShieldAlert,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { Equipment, EquipmentLoan } from '../types';
import {
  EQUIPMENT_CATEGORY_LABEL,
  EQUIPMENT_STATUS_META,
  formatDateTimeId,
  getDateTimeLocalOffset,
  isOverdueDate,
} from '../utils/labels';
import { CameraCapture } from './CameraCapture';
import { EquipmentCategoryIcon } from './DomainIcons';

interface EquipmentDetailPageProps {
  store: AppStore;
  equipmentId: string;
  onBack: () => void;
  onOpenBooking: (equipmentId: string) => void;
  onOpenEquipmentHistory: (equipmentId: string) => void;
}

export const EquipmentDetailPage: React.FC<EquipmentDetailPageProps> = ({
  store,
  equipmentId,
  onBack,
  onOpenBooking,
  onOpenEquipmentHistory,
}) => {
  const equipment = store.equipment.find((e) => e.id === equipmentId);
  const [showBorrowModal, setShowBorrowModal] = useState(false);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null);

  if (!equipment) {
    return (
      <div key="equipment-missing" className="space-y-4 lg:mx-auto lg:max-w-2xl">
        <button onClick={onBack} className="btn btn-secondary">
          <ArrowLeft className="w-3.5 h-3.5" />
          List Alat
        </button>
        <div className="card-flat px-5 py-8 text-center text-[13px] font-semibold text-[var(--ink-2)]">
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

  const handleDeleteEquipment = () => {
    if (status === 'DIPINJAM') return;
    if (window.confirm(`Hapus "${equipment.name}" dari daftar alat?`)) {
      store.deleteEquipment(equipment.id);
      onBack();
    }
  };

  return (
    <div key={`equipment-${equipment.id}`} className="space-y-4 lg:mx-auto lg:max-w-2xl">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button onClick={onBack} className="btn btn-secondary">
          <ArrowLeft className="w-3.5 h-3.5" />
          List Alat
        </button>

        <div className="flex items-center gap-1.5">
          {status === 'DI_SEKRE' && (
            <button
              onClick={handleDeleteEquipment}
              title="Hapus Alat"
              aria-label="Hapus alat"
              className="icon-btn danger"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <span className="tag" data-tone={statusMeta.tone}>
            <i />
            {statusMeta.label}
          </span>
        </div>
      </div>

      {/* Equipment Summary Card */}
      <div className={`card-flat p-5 space-y-4 ${status === 'DI_SEKRE' ? 'tone-green' : 'tone-amber'}`}>
        <div className="flex items-center gap-3.5">
          <span className="tile tile-lg">
            <EquipmentCategoryIcon cat={equipment.category} className="w-6 h-6" />
          </span>
          <div className="min-w-0">
            <span className="section-label">
              {EQUIPMENT_CATEGORY_LABEL[equipment.category]}
            </span>
            <h2 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--ink)] leading-tight mt-0.5">
              {equipment.name}
            </h2>
          </div>
        </div>

        <div className="space-y-2 pt-3 border-t border-[var(--line)] text-[13px] text-[var(--ink-2)]">
          <div className="flex items-center gap-2">
            <UserIcon className="w-3.5 h-3.5 text-[var(--ink-3)] shrink-0" />
            <span>
              Pemilik: <strong className="font-semibold text-[var(--ink)]">{equipment.ownerName}</strong>
            </span>
          </div>
          {equipment.ownerContact && (
            <div className="flex items-center gap-2">
              <Phone className="w-3.5 h-3.5 text-[var(--ink-3)] shrink-0" />
              <span>{equipment.ownerContact}</span>
            </div>
          )}
          {equipment.accessoriesList && (
            <div className="flex items-start gap-2">
              <Package className="w-3.5 h-3.5 text-[var(--ink-3)] shrink-0 mt-0.5" />
              <span>{equipment.accessoriesList}</span>
            </div>
          )}
        </div>
      </div>

      {/* Active Loan Info */}
      {activeLoan && (
        <div className="card-flat p-4 space-y-3 tone-amber">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-[var(--ink)]">Info Peminjaman Aktif</span>
            {overdue && (
              <span className="tag" data-tone="crit">
                <i />
                Terlambat
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 text-[12px]">
            <div className="info-box">
              <p className="info-label">Peminjam</p>
              <p className="font-semibold text-[var(--ink)] mt-0.5">{activeLoan.borrowerName}</p>
            </div>
            <div className="info-box">
              <p className="info-label">Diambil</p>
              <p className="font-semibold text-[var(--ink)] mt-0.5">
                {formatDateTimeId(activeLoan.pickedUpAt)}
              </p>
            </div>
            <div className="info-box col-span-2 flex items-center justify-between gap-2">
              <div>
                <p className="info-label">Rencana Kembali</p>
                <p
                  className={`font-semibold mt-0.5 ${
                    overdue ? 'text-[var(--crit-ink)]' : 'text-[var(--ink)]'
                  }`}
                >
                  {formatDateTimeId(activeLoan.dueReturnAt)}
                </p>
              </div>
              <Calendar className="w-4 h-4 text-[var(--ink-3)] shrink-0" />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setZoomPhoto(activeLoan.pickupPhotoUrl)}
            className="w-full relative rounded-[14px] overflow-hidden border border-[var(--line)] h-40 bg-[var(--hero-hill)] cursor-pointer group"
          >
            <img
              src={activeLoan.pickupPhotoUrl}
              alt="Foto Pengambilan"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <span className="absolute bottom-2 left-2 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-sm text-white text-[11px] font-semibold">
              Foto Pengambilan · Ketuk perbesar
            </span>
          </button>

          {activeLoan.pickupConditionNote && (
            <p className="text-[12px] text-[var(--ink-2)] info-box">
              {activeLoan.pickupConditionNote}
            </p>
          )}
        </div>
      )}

      {/* Primary Action Button */}
      {status === 'DI_SEKRE' ? (
        <button
          onClick={() => setShowBorrowModal(true)}
          className="btn btn-primary btn-lg btn-block"
        >
          <Camera className="w-4 h-4" />
          Pinjam Alat Ini
        </button>
      ) : (
        <button
          onClick={() => setShowReturnModal(true)}
          className="btn btn-primary btn-lg btn-block"
        >
          <RotateCcw className="w-4 h-4" />
          Kembalikan Alat (Wajib Foto)
        </button>
      )}

      {/* Branch Buttons: Booking & History for this item */}
      <div className="space-y-2">
        <button
          onClick={() => onOpenBooking(equipment.id)}
          className="card-modern w-full p-3.5 flex items-center justify-between gap-2 text-left group cursor-pointer tone-blue"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="tile tile-sm">
              <CalendarRange className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold text-[var(--ink)]">
                Jadwal &amp; Booking Alat Ini
              </span>
              <span className="block text-[11px] text-[var(--ink-3)] mt-0.5">
                {store.bookings.filter((b) => b.equipmentId === equipment.id).length} jadwal booking
              </span>
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-[var(--ink-3)] shrink-0 transition-transform group-hover:translate-x-0.5" />
        </button>

        <button
          onClick={() => onOpenEquipmentHistory(equipment.id)}
          className="card-modern w-full p-3.5 flex items-center justify-between gap-2 text-left group cursor-pointer tone-neutral"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="tile tile-sm">
              <History className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold text-[var(--ink)]">
                Riwayat Alat Ini
              </span>
              <span className="block text-[11px] text-[var(--ink-3)] mt-0.5">
                {historyCount} catatan peminjaman
              </span>
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-[var(--ink-3)] shrink-0 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>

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
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer"
        >
          <img
            src={zoomPhoto}
            alt="Zoom Foto"
            className="max-w-full max-h-[85vh] rounded-[20px] object-contain"
          />
        </div>
      )}
    </div>
  );
};

const BorrowFormModal: React.FC<{
  store: AppStore;
  equipment: Equipment;
  onClose: () => void;
}> = ({ store, equipment, onClose }) => {
  const [borrowerName, setBorrowerName] = useState('');
  const [pickedUpAt, setPickedUpAt] = useState(() => getDateTimeLocalOffset(0));
  const [dueReturnAt, setDueReturnAt] = useState(() => getDateTimeLocalOffset(1));
  const [pickupConditionNote, setPickupConditionNote] = useState('');
  const [pickupPhotoUrl, setPickupPhotoUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const canSubmit =
    !submitting &&
    Boolean(borrowerName.trim()) &&
    Boolean(pickedUpAt) &&
    Boolean(dueReturnAt) &&
    Boolean(pickupPhotoUrl);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await store.borrowEquipment({
        equipmentId: equipment.id,
        borrowerName: borrowerName.trim(),
        pickedUpAt,
        dueReturnAt,
        pickupConditionNote: pickupConditionNote.trim() || undefined,
        pickupPhotoUrl,
      });
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan peminjaman.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-sheet">
        <div className="modal-head">
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-[var(--ink)]">Pinjam Alat</h3>
            <p className="text-[12px] text-[var(--ink-3)] truncate">{equipment.name}</p>
          </div>
          <button onClick={onClose} aria-label="Tutup" className="modal-x">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <div>
            <label className="field-label">Nama Peminjam *</label>
            <input
              type="text"
              required
              autoFocus
              placeholder="Nama lengkap / PIC"
              value={borrowerName}
              onChange={(e) => setBorrowerName(e.target.value)}
              className="input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="field-label">Kapan Diambil *</label>
              <input
                type="datetime-local"
                required
                value={pickedUpAt}
                onChange={(e) => setPickedUpAt(e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label className="field-label">Kapan Dikembalikan *</label>
              <input
                type="datetime-local"
                required
                value={dueReturnAt}
                onChange={(e) => setDueReturnAt(e.target.value)}
                className="input"
              />
            </div>
          </div>

          <div>
            <label className="field-label">Catatan Kondisi (Opsional)</label>
            <input
              type="text"
              placeholder="Mulus, baterai penuh..."
              value={pickupConditionNote}
              onChange={(e) => setPickupConditionNote(e.target.value)}
              className="input"
            />
          </div>

          <CameraCapture
            label="Foto Alat saat Diambil"
            photoUrl={pickupPhotoUrl}
            onPhotoReady={setPickupPhotoUrl}
            onClear={() => setPickupPhotoUrl('')}
          />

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
              {submitting ? 'Mengunggah foto...' : 'Konfirmasi Pinjam'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const ReturnFormModal: React.FC<{
  store: AppStore;
  equipment: Equipment;
  loan: EquipmentLoan;
  onClose: () => void;
}> = ({ store, equipment, loan, onClose }) => {
  const [hasIssue, setHasIssue] = useState(false);
  const [returnConditionNote, setReturnConditionNote] = useState('');
  const [returnPhotoUrl, setReturnPhotoUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const canSubmit = !submitting && Boolean(returnPhotoUrl);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await store.returnEquipment({
        loanId: loan.id,
        hasIssue,
        returnConditionNote: returnConditionNote.trim() || 'Kembali ke sekre dalam kondisi baik',
        returnPhotoUrl,
      });
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan pengembalian.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-sheet">
        <div className="modal-head">
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-[var(--ink)]">Kembalikan Alat</h3>
            <p className="text-[12px] text-[var(--ink-3)] truncate">{equipment.name}</p>
          </div>
          <button onClick={onClose} aria-label="Tutup" className="modal-x">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setHasIssue(false)}
              aria-pressed={!hasIssue}
              className={`p-3 rounded-[14px] border text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                !hasIssue
                  ? 'bg-[var(--good-bg)] border-[var(--accent)] text-[var(--accent-text)]'
                  : 'bg-[var(--ctl)] border-[var(--border)] text-[var(--ink-2)]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              Baik
            </button>
            <button
              type="button"
              onClick={() => setHasIssue(true)}
              aria-pressed={hasIssue}
              className={`p-3 rounded-[14px] border text-[13px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                hasIssue
                  ? 'bg-[var(--crit-bg)] border-[var(--crit)] text-[var(--crit-ink)]'
                  : 'bg-[var(--ctl)] border-[var(--border)] text-[var(--ink-2)]'
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
              Bermasalah
            </button>
          </div>

          <div>
            <label className="field-label">Catatan Pengembalian (Opsional)</label>
            <input
              type="text"
              placeholder="Sudah taruh di sekre / diserahkan ke pemilik..."
              value={returnConditionNote}
              onChange={(e) => setReturnConditionNote(e.target.value)}
              className="input"
            />
          </div>

          <CameraCapture
            label="Foto Alat saat Dikembalikan"
            photoUrl={returnPhotoUrl}
            onPhotoReady={setReturnPhotoUrl}
            onClear={() => setReturnPhotoUrl('')}
          />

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
            <button
              type="submit"
              disabled={!canSubmit}
              className={`btn btn-block sm:btn-block ${hasIssue ? 'btn-danger' : 'btn-primary'}`}
            >
              {submitting ? 'Mengunggah foto...' : 'Selesai & Taruh di Sekre'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
