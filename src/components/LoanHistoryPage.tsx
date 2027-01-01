import { PageSkeleton } from './Skeleton';
import { ProtectedPhoto } from './ProtectedPhoto';
import { useModalMotion } from './useModalMotion';
import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  ChevronRight,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { Equipment, EquipmentLoan } from '../types';
import { formatDateTimeId, LOAN_STATUS_META } from '../utils/labels';
import { EquipmentCategoryIcon } from './DomainIcons';
import { formatBookingRange } from '../utils/bookingCalendar';
import { Select } from './Select';

interface LoanHistoryPageProps {
  store: AppStore;
  filterEquipmentId?: string;
  onBack: () => void;
}

export const LoanHistoryPage: React.FC<LoanHistoryPageProps> = ({
  store,
  filterEquipmentId,
  onBack,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'BORROWED' | 'DONE' | 'ISSUE_REPORTED'>('ALL');
  const [selectedLoan, setSelectedLoan] = useState<EquipmentLoan | null>(null);

  const filteredEquipment = filterEquipmentId
    ? store.equipment.find((e) => e.id === filterEquipmentId)
    : undefined;

  const loans = store.loans.filter((l) => {
    if (filterEquipmentId && l.equipmentId !== filterEquipmentId) return false;
    if (statusFilter === 'BORROWED') return l.status === 'BORROWED';
    if (statusFilter === 'ISSUE_REPORTED') return l.status === 'ISSUE_REPORTED';
    if (statusFilter === 'DONE') return l.status !== 'BORROWED';
    return true;
  });

  if (store.loading && !store.equipment.length) return <PageSkeleton />;

  return (
    <div key="loan-history" className="space-y-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button onClick={onBack} className="btn btn-secondary">
          <ArrowLeft className="w-3.5 h-3.5" />
          List Alat
        </button>
      </div>

      {/* Header + Filter Dropdown */}
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--ink)] leading-tight">
            Riwayat Peminjaman
          </h2>
          {filteredEquipment && (
            <p className="meta-text mt-1 truncate">
              {filteredEquipment.name}
            </p>
          )}
        </div>

        <Select
          value={statusFilter}
          onChange={(v) => setStatusFilter(v as 'ALL' | 'BORROWED' | 'DONE' | 'ISSUE_REPORTED')}
          ariaLabel="Filter riwayat"
          className="w-[124px] shrink-0"
          options={[
            { value: 'ALL', label: 'Semua' },
            { value: 'BORROWED', label: 'Dipinjam' },
            { value: 'DONE', label: 'Selesai' },
            { value: 'ISSUE_REPORTED', label: 'Bermasalah' },
          ]}
        />
      </div>

      {/* Compact History Cards -> Click for Side-by-Side Photos */}
      <div className="grid gap-2 lg:grid-cols-2 stagger">
        {loans.length === 0 ? (
          <div className="card-flat px-5 py-8 text-center lg:col-span-2">
            <p className="text-[13px] font-semibold text-[var(--ink-3)]">
              Belum ada riwayat peminjaman
            </p>
          </div>
        ) : (
          loans.map((loan) => {
            const eq = store.equipment.find((e) => e.id === loan.equipmentId);
            const statusMeta = LOAN_STATUS_META[loan.status];
            return (
              <button
                key={loan.id}
                onClick={() => setSelectedLoan(loan)}
                className="card-modern w-full p-3.5 flex items-center justify-between gap-3 text-left group active:scale-[0.99] tone-neutral"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="tile">
                    {eq ? (
                      <EquipmentCategoryIcon cat={eq.category} className="w-4 h-4" />
                    ) : (
                      <Camera className="w-4 h-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[var(--ink)] truncate">
                      {eq?.name ?? 'Alat'}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--ink-3)] mt-0.5">
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink-2)]">
                        <UserIcon className="w-3 h-3 text-[var(--ink-3)]" />
                        {loan.borrowerName}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {formatBookingRange(loan.pickedUpAt, loan.dueReturnAt)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="tag" data-tone={statusMeta.tone}>
                    <i />
                    {statusMeta.label}
                  </span>
                  <ChevronRight className="w-4 h-4 text-[var(--ink-3)] transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Photo Comparison Detail Modal */}
      {selectedLoan && (
        <LoanDetailPhotosModal
          loan={selectedLoan}
          equipment={store.equipment.find((e) => e.id === selectedLoan.equipmentId)}
          onClose={() => setSelectedLoan(null)}
        />
      )}
    </div>
  );
};

const LoanDetailPhotosModal: React.FC<{
  loan: EquipmentLoan;
  equipment?: Equipment;
  onClose: () => void;
}> = ({ loan, equipment, onClose: onDismiss }) => {
  const { close: onClose, complete, dialogProps } = useModalMotion(onDismiss);
  return (
  <dialog {...dialogProps} className="animated-modal modal-shell modal-shell-wide" aria-label="Foto riwayat peminjaman">
    <div className="modal-sheet wide">
      <div className="modal-head">
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-[var(--ink)] truncate">
            {equipment?.name ?? 'Alat'}
          </h3>
          <p className="text-[12px] text-[var(--ink-3)] truncate">
            Peminjam: <strong className="font-semibold text-[var(--ink-2)]">{loan.borrowerName}</strong> · Pemilik:{' '}
            {equipment?.ownerName ?? '-'}
          </p>
        </div>
        <button onClick={onClose} aria-label="Tutup" className="modal-x">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="modal-body">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Pickup */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <span className="tag" data-tone="warn">
                Diambil
              </span>
              <span className="text-[11px] text-[var(--ink-3)]">
                {formatBookingRange(loan.pickedUpAt, loan.dueReturnAt)}
              </span>
            </div>
            <ProtectedPhoto
              src={loan.pickupPhotoUrl}
              alt="Foto Diambil"
              className="w-full h-52 object-contain rounded-[14px] bg-[var(--hero-hill)]"
            />
            {loan.pickupConditionNote && (
              <p className="text-[12px] text-[var(--ink-2)] info-box">
                {loan.pickupConditionNote}
              </p>
            )}
          </div>

          {/* Return */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <span className="tag" data-tone="good">
                Dikembalikan
              </span>
              <span className="text-[11px] text-[var(--ink-3)]">
                {loan.returnedAt
                  ? formatDateTimeId(loan.returnedAt)
                  : `Target ${formatDateTimeId(loan.dueReturnAt)}`}
              </span>
            </div>
            {loan.returnPhotoUrl ? (
              <>
                <ProtectedPhoto
                  src={loan.returnPhotoUrl}
                  alt="Foto Dikembalikan"
                  className="w-full h-52 object-contain rounded-[14px] bg-[var(--hero-hill)]"
                />
                {loan.returnConditionNote && (
                  <p className="text-[12px] text-[var(--ink-2)] info-box">
                    {loan.returnConditionNote}
                  </p>
                )}
              </>
            ) : (
              <div className="h-52 rounded-[14px] border-2 border-dashed border-[var(--border)] bg-[var(--surface-2)] flex flex-col items-center justify-center text-[var(--ink-3)] gap-1.5">
                <Camera className="w-6 h-6" />
                <p className="text-[12px] font-semibold">Masih dipinjam</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  </dialog>
);
};
