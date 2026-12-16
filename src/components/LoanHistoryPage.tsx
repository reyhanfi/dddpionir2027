import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  ChevronDown,
  ChevronRight,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { Equipment, EquipmentLoan } from '../types';
import { formatDateTimeId, LOAN_STATUS_META } from '../utils/labels';
import { EquipmentCategoryIcon } from './DomainIcons';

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
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'BORROWED' | 'DONE'>('ALL');
  const [selectedLoan, setSelectedLoan] = useState<EquipmentLoan | null>(null);

  const filteredEquipment = filterEquipmentId
    ? store.equipment.find((e) => e.id === filterEquipmentId)
    : undefined;

  const loans = store.loans.filter((l) => {
    if (filterEquipmentId && l.equipmentId !== filterEquipmentId) return false;
    if (statusFilter === 'BORROWED') return l.status === 'BORROWED';
    if (statusFilter === 'DONE') return l.status !== 'BORROWED';
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-200/80 text-xs font-bold text-zinc-700 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali
        </button>
      </div>

      {/* Header + Filter Dropdown */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-zinc-950 leading-tight">
            Riwayat Peminjaman
          </h2>
          {filteredEquipment && (
            <p className="text-xs text-zinc-400 font-medium mt-0.5">{filteredEquipment.name}</p>
          )}
        </div>

        <div className="relative shrink-0">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'BORROWED' | 'DONE')}
            aria-label="Filter riwayat"
            className="appearance-none rounded-2xl bg-white border border-zinc-200/90 pl-3.5 pr-8 py-2 text-xs font-bold text-zinc-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
          >
            <option value="ALL">Semua</option>
            <option value="BORROWED">Dipinjam</option>
            <option value="DONE">Selesai</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-zinc-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
        </div>
      </div>

      {/* Compact History Cards -> Click for Side-by-Side Photos */}
      <div className="space-y-2.5">
        {loans.length === 0 ? (
          <div className="card-modern rounded-2xl p-8 text-center">
            <p className="text-xs font-bold text-zinc-400">Belum ada riwayat peminjaman</p>
          </div>
        ) : (
          loans.map((loan) => {
            const eq = store.equipment.find((e) => e.id === loan.equipmentId);
            const statusMeta = LOAN_STATUS_META[loan.status];
            return (
              <button
                key={loan.id}
                onClick={() => setSelectedLoan(loan)}
                className="w-full card-modern rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left group transition-all active:scale-[0.99] cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0">
                    {eq ? (
                      <EquipmentCategoryIcon cat={eq.category} className="w-4 h-4" />
                    ) : (
                      <Camera className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-zinc-950 truncate group-hover:text-indigo-600">
                      {eq?.name ?? 'Alat'}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-zinc-400 mt-0.5">
                      <span className="inline-flex items-center gap-1 text-zinc-600 font-semibold">
                        <UserIcon className="w-3 h-3 text-zinc-400" />
                        {loan.borrowerName}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {formatDateTimeId(loan.pickedUpAt)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full ${statusMeta.badge}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                    {statusMeta.label}
                  </span>
                  <ChevronRight className="w-4 h-4 text-zinc-300 group-hover:text-zinc-600" />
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
}> = ({ loan, equipment, onClose }) => (
  <div className="fixed inset-0 z-50 bg-zinc-950/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
    <div className="bg-white w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
      <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between">
        <div>
          <h3 className="font-extrabold text-zinc-950 text-sm">{equipment?.name ?? 'Alat'}</h3>
          <p className="text-[11px] text-zinc-500">
            Peminjam: <strong>{loan.borrowerName}</strong> · Pemilik: {equipment?.ownerName ?? '-'}
          </p>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-xl text-zinc-400 hover:bg-zinc-100 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-5 overflow-y-auto space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Pickup */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-800">
                Diambil
              </span>
              <span className="text-[11px] text-zinc-400">{formatDateTimeId(loan.pickedUpAt)}</span>
            </div>
            <img
              src={loan.pickupPhotoUrl}
              alt="Foto Diambil"
              className="w-full h-52 object-contain rounded-2xl bg-zinc-950"
            />
            {loan.pickupConditionNote && (
              <p className="text-xs text-zinc-600 bg-zinc-50 p-3 rounded-xl">
                {loan.pickupConditionNote}
              </p>
            )}
          </div>

          {/* Return */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-800">
                Dikembalikan
              </span>
              <span className="text-[11px] text-zinc-400">
                {loan.returnedAt
                  ? formatDateTimeId(loan.returnedAt)
                  : `Target ${formatDateTimeId(loan.dueReturnAt)}`}
              </span>
            </div>
            {loan.returnPhotoUrl ? (
              <>
                <img
                  src={loan.returnPhotoUrl}
                  alt="Foto Dikembalikan"
                  className="w-full h-52 object-contain rounded-2xl bg-zinc-950"
                />
                {loan.returnConditionNote && (
                  <p className="text-xs text-zinc-600 bg-zinc-50 p-3 rounded-xl">
                    {loan.returnConditionNote}
                  </p>
                )}
              </>
            ) : (
              <div className="h-52 rounded-2xl border-2 border-dashed border-zinc-200 bg-zinc-50 flex flex-col items-center justify-center text-zinc-400 gap-1.5">
                <Camera className="w-6 h-6" />
                <p className="text-xs font-semibold">Masih dipinjam</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  </div>
);
