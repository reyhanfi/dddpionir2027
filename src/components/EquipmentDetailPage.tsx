import { PageSkeleton } from './Skeleton';
import { DateTimePicker } from './DateTimePicker';
import { ConfirmDialog } from './ConfirmDialog';
import { ProtectedPhoto } from './ProtectedPhoto';
import { useModalMotion } from './useModalMotion';
import React, { useEffect, useRef, useState } from 'react';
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
import { Equipment, EquipmentLoan, EquipmentBooking } from '../types';
import {
  EQUIPMENT_CATEGORY_LABEL,
  EQUIPMENT_STATUS_META,
  formatDateTimeId,
  getDateTimeLocalOffset,
  isOverdueDate,
} from '../utils/labels';
import { CameraCapture } from './CameraCapture';
import { canManageRecord, isReserved, timeRangeError } from '../utils/bookingFlow';
import { formatBookingRange } from '../utils/bookingCalendar';
import { EquipmentCategoryIcon } from './DomainIcons';

interface EquipmentDetailPageProps {
  store: AppStore;
  equipmentId: string;
  pickupBookingId?: string;
  returnLoanId?: string;
  onBack: () => void;
  onOpenBooking: (equipmentId: string) => void;
  onOpenEquipmentHistory: (equipmentId: string) => void;
}

export const EquipmentDetailPage: React.FC<EquipmentDetailPageProps> = ({
  store,
  equipmentId,
  pickupBookingId,
  returnLoanId,
  onBack,
  onOpenBooking,
  onOpenEquipmentHistory,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const foundEquipment = store.equipment.find((e) => e.id === equipmentId);
  const previousEquipment = useRef(foundEquipment);
  if (foundEquipment) previousEquipment.current = foundEquipment;
  const equipment = foundEquipment || (confirmDelete ? previousEquipment.current : undefined);
  const [showBorrowModal, setShowBorrowModal] = useState(false);
  const [pickupBooking, setPickupBooking] = useState<EquipmentBooking | undefined>();
  const handledAction = useRef('');
  useEffect(() => {
    const action = pickupBookingId || returnLoanId;
    if (!action || handledAction.current === action || store.loading) return;
    if (pickupBookingId) {
      const reservation = store.bookings.find(b => b.id === pickupBookingId && isReserved(b));
      if (reservation && canManageRecord(reservation.bookerId, store.currentMemberId, store.isOrganizer)) { setPickupBooking(reservation); setShowBorrowModal(true); }
    } else if (returnLoanId) {
      const loan = store.loans.find(l => l.id === returnLoanId && l.status === 'BORROWED');
      if (loan && canManageRecord(loan.borrowerId, store.currentMemberId, store.isOrganizer)) setShowReturnModal(true);
    }
    handledAction.current = action;
  }, [pickupBookingId, returnLoanId, store.loading, store.bookings, store.loans, store.currentMemberId, store.isOrganizer]);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null);
  const zoomMotion = useModalMotion(() => setZoomPhoto(null), { open: Boolean(zoomPhoto) });

  if (!equipment) {
    if (store.loading) return <PageSkeleton />;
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
  const status = store.getEquipmentStatus(equipment.id);
  const booking = store.getEquipmentBooking(equipment.id);
  const statusMeta = EQUIPMENT_STATUS_META[status];
  const overdue = activeLoan ? isOverdueDate(activeLoan.dueReturnAt) : false;

  const handleDeleteEquipment = () => { if (status !== 'DIPINJAM') setConfirmDelete(true); };

  return (
    <div key={`equipment-${equipment.id}`} className="space-y-4 lg:mx-auto lg:max-w-2xl">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button onClick={onBack} className="btn btn-secondary">
          <ArrowLeft className="w-3.5 h-3.5" />
          List Alat
        </button>

        <div className="flex items-center gap-1.5">
          {status === 'DI_SEKRE' && store.isOrganizer && (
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
            {activeLoan ? 'Sedang dipinjam' : 'Di Sekre'}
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

      {booking && <div className="equipment-booking-info"><strong>{status === 'DIBOOKING' ? 'Jadwal sedang dipesan' : 'Ada booking mendatang'}</strong><span>{booking.bookerName} · {formatBookingRange(booking.startAt, booking.endAt)}</span><small>Booking belum berarti barang sudah diambil.</small></div>}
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
            <ProtectedPhoto
              src={activeLoan.pickupPhotoUrl}
              alt="Foto Pengambilan"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <span className="absolute bottom-2 left-2 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-sm text-white text-[11px] font-semibold">
              Foto Pengambilan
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
      {!activeLoan ? (
        <button
          onClick={() => {
            const mine = store.bookings.find(b => b.equipmentId === equipment.id && isReserved(b) && b.bookerId === store.currentMemberId && new Date(b.endAt).getTime() > Date.now());
            setPickupBooking(mine); setShowBorrowModal(true);
          }}
          className="btn btn-primary btn-lg btn-block"
        >
          <Camera className="w-4 h-4" />
          Konfirmasi pengambilan
        </button>
      ) : canManageRecord(activeLoan.borrowerId, store.currentMemberId, store.isOrganizer) ? (
        <button
          onClick={() => setShowReturnModal(true)}
          className="btn btn-primary btn-lg btn-block"
        >
          <RotateCcw className="w-4 h-4" />
          Kembalikan Alat
        </button>
      ) : <p className="field-hint">{activeLoan.borrowerId ? 'Pengembalian dikonfirmasi oleh peminjam atau admin.' : 'Catatan lama ini belum terhubung ke akun. Hubungi admin untuk mengonfirmasi pengembalian.'}</p>}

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
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-[var(--ink-3)] shrink-0 transition-transform group-hover:translate-x-0.5" />
        </button>
      </div>

      {showBorrowModal && (
        <BorrowFormModal
          store={store}
          equipment={equipment}
          booking={pickupBooking}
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

      {confirmDelete && <ConfirmDialog title="Hapus alat?" message={`${equipment.name} akan dihapus dari daftar, beserta jadwal dan riwayat terkait.`} confirmLabel="Ya, hapus alat" onConfirm={() => store.deleteEquipment(equipment.id)} onClose={confirmed => { setConfirmDelete(false); if (confirmed) onBack(); }} />}
      {zoomPhoto && <dialog {...zoomMotion.dialogProps} className="photo-dialog animated-modal" aria-label="Foto kondisi alat">
        <div className="photo-dialog-head"><h3>Foto kondisi alat</h3><button type="button" className="icon-btn" aria-label="Tutup foto alat" onClick={zoomMotion.close}><X size={20} /></button></div>
        <ProtectedPhoto src={zoomPhoto} alt="Foto kondisi alat" />
      </dialog>}

    </div>
  );
};

export const BorrowFormModal: React.FC<{
  store: AppStore;
  equipment: Equipment;
  booking?: EquipmentBooking;
  onClose: () => void;
}> = ({ store, equipment, booking, onClose: onDismiss }) => {
  const borrowerName = booking?.bookerName || store.currentMemberName;
  const [pickedUpAt, setPickedUpAt] = useState(() => getDateTimeLocalOffset(0));
  const [dueReturnAt, setDueReturnAt] = useState(() => {
    if (!booking) return getDateTimeLocalOffset(1);
    const end = new Date(booking.endAt);
    const local = new Date(end.getTime() - end.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  });
  const [pickupConditionNote, setPickupConditionNote] = useState('');
  const [pickupPhotoUrl, setPickupPhotoUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const rangeError = timeRangeError(pickedUpAt, dueReturnAt, true);
  const canSubmit =
    !submitting && !rangeError &&
    Boolean(borrowerName.trim()) &&
    Boolean(pickedUpAt) &&
    Boolean(dueReturnAt) &&
    Boolean(pickupPhotoUrl);

  const { close: onClose, complete, dialogProps } = useModalMotion(onDismiss, { blocked: submitting });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await store.borrowEquipment({
        equipmentId: equipment.id,
        bookingId: booking?.id,
        borrowerName: borrowerName.trim(),
        pickedUpAt,
        dueReturnAt,
        pickupConditionNote: pickupConditionNote.trim() || undefined,
        pickupPhotoUrl,
      });
      complete();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan peminjaman.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog {...dialogProps} className="animated-modal modal-shell" aria-label="Pinjam alat">
      <div className="modal-sheet">
        <div className="modal-head">
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-[var(--ink)]">Konfirmasi pengambilan</h3>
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
              readOnly
              aria-describedby="borrower-account-hint"
              className="input"
            />
          </div>

          <p id="borrower-account-hint" className="field-hint">Identitas mengikuti akun peminjam.</p>
          {booking && <div className="flow-summary"><strong>Dari booking</strong><span>{formatBookingRange(booking.startAt, booking.endAt)}</span></div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="field-label">Kapan Diambil *</label>
              <DateTimePicker required value={pickedUpAt} onChange={setPickedUpAt} label="Tanggal pengambilan" />
            </div>
            <div>
              <label className="field-label">Kapan Dikembalikan *</label>
              <DateTimePicker required value={dueReturnAt} onChange={setDueReturnAt} label="Tanggal pengembalian" />
            </div>
          </div>

          {rangeError && <p className="field-error" role="alert">{rangeError}</p>}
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

          {!pickupPhotoUrl && <p className="field-hint">Tambahkan foto kondisi barang untuk mengaktifkan konfirmasi.</p>}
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
    </dialog>
  );
};

const ReturnFormModal: React.FC<{
  store: AppStore;
  equipment: Equipment;
  loan: EquipmentLoan;
  onClose: () => void;
}> = ({ store, equipment, loan, onClose: onDismiss }) => {
  const [hasIssue, setHasIssue] = useState(false);
  const [returnConditionNote, setReturnConditionNote] = useState('');
  const [returnPhotoUrl, setReturnPhotoUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const canSubmit = !submitting && Boolean(returnPhotoUrl) && (!hasIssue || Boolean(returnConditionNote.trim()));

  const { close: onClose, complete, dialogProps } = useModalMotion(onDismiss, { blocked: submitting });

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
      complete();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal menyimpan pengembalian.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog {...dialogProps} className="animated-modal modal-shell" aria-label="Kembalikan alat">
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
            <label className="field-label">Catatan Pengembalian {hasIssue ? '*' : '(Opsional)'}</label>
            <input
              type="text"
              required={hasIssue}
              placeholder={hasIssue ? 'Jelaskan kerusakan atau kelengkapan yang kurang' : 'Sudah taruh di sekre / diserahkan ke pemilik...'}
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

          {!returnPhotoUrl && <p className="field-hint">Tambahkan foto kondisi saat dikembalikan.</p>}
          {hasIssue && !returnConditionNote.trim() && <p className="field-error">Jelaskan masalah barang sebelum mengirim.</p>}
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
              {submitting ? 'Mengunggah foto...' : 'Konfirmasi pengembalian'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
};
