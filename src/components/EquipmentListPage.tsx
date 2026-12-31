import { useModalMotion } from './useModalMotion';
import React, { useState } from 'react';
import {
  ArrowLeft,
  CalendarRange,
  ChevronRight,
  History,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { EquipmentCategory, EquipmentStatus } from '../types';
import {
  formatDateTimeId,
  EQUIPMENT_CATEGORY_LABEL,
  EQUIPMENT_STATUS_META,
} from '../utils/labels';
import { EquipmentCategoryIcon } from './DomainIcons';
import { Select } from './Select';

interface EquipmentListPageProps {
  store: AppStore;
  onBack: () => void;
  onSelectEquipment: (equipmentId: string) => void;
  onOpenBooking: () => void;
  onOpenHistory: () => void;
}

const EQUIPMENT_CATEGORIES = Object.keys(EQUIPMENT_CATEGORY_LABEL) as EquipmentCategory[];

export const EquipmentListPage: React.FC<EquipmentListPageProps> = ({
  store,
  onBack,
  onSelectEquipment,
  onOpenBooking,
  onOpenHistory,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | EquipmentStatus>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | EquipmentCategory>('ALL');
  const [showAddModal, setShowAddModal] = useState(false);

  const items = store.equipment.filter((eq) => {
    if (statusFilter !== 'ALL' && store.getEquipmentStatus(eq.id) !== statusFilter) {
      return false;
    }
    if (categoryFilter !== 'ALL' && eq.category !== categoryFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const matchName = eq.name.toLowerCase().includes(q);
      const matchOwner = eq.ownerName.toLowerCase().includes(q);
      if (!matchName && !matchOwner) return false;
    }
    return true;
  });

  const diSekreCount = store.equipment.filter(
    (eq) => store.getEquipmentStatus(eq.id) === 'DI_SEKRE'
  ).length;
  const dipinjamCount = store.equipment.filter(eq => store.getEquipmentStatus(eq.id) === 'DIPINJAM').length;
  const dibookingCount = store.equipment.filter(eq => store.getEquipmentStatus(eq.id) === 'DIBOOKING').length;
  const hasActiveFilter =
    statusFilter !== 'ALL' || categoryFilter !== 'ALL' || Boolean(searchQuery.trim());

  return (
    <div key="equipment-list" className="space-y-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button onClick={onBack} className="btn btn-secondary">
          <ArrowLeft className="w-3.5 h-3.5" />
          Beranda
        </button>

        <button onClick={() => setShowAddModal(true)} className="btn btn-primary">
          <Plus className="w-3.5 h-3.5" />
          Tambah Alat
        </button>
      </div>

      {/* Title + ringkasan status */}
      <div className="card-flat p-4">
        <div className="flex items-center gap-3 mb-4">
          <span className="tile tile-lg tone-green">
            <CalendarRange className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--ink)] leading-tight">
              List Alat
            </h2>
            <p className="meta-text mt-0.5">
              {diSekreCount} tersedia · {dibookingCount} dibooking · {dipinjamCount} dipinjam
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 overflow-hidden rounded-[14px] border border-[var(--line)] bg-[var(--card)]">
          <div className="p-3 border-r border-[var(--line)]">
            <p className="info-label">Di Sekre</p>
            <p className="mt-1 text-[24px] font-semibold leading-none tracking-[-0.03em] text-[var(--accent-text)]">
              {diSekreCount}
            </p>
          </div>
          <div className="p-3 border-r border-[var(--line)]"><p className="info-label">Dibooking</p><p className="mt-1 text-[24px] font-semibold leading-none text-[var(--warn-ink)]">{dibookingCount}</p></div>
          <div className="p-3">
            <p className="info-label">Dipinjam</p>
            <p className="mt-1 text-[24px] font-semibold leading-none tracking-[-0.03em] text-[var(--warn-ink)]">
              {dipinjamCount}
            </p>
          </div>
        </div>
      </div>

      {/* Branch Buttons: Booking Timeline & Riwayat */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={onOpenBooking}
          className="card-modern p-3 flex items-center justify-between gap-2 text-left group active:scale-[0.99] tone-blue"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="tile tile-sm">
              <CalendarRange className="w-4 h-4" />
            </span>
            <span className="text-[13px] font-semibold text-[var(--ink)] truncate">
              Booking Alat
            </span>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-[var(--ink-3)] shrink-0" />
        </button>

        <button
          onClick={onOpenHistory}
          className="card-modern p-3 flex items-center justify-between gap-2 text-left group active:scale-[0.99] tone-neutral"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="tile tile-sm">
              <History className="w-4 h-4" />
            </span>
            <span className="text-[13px] font-semibold text-[var(--ink)] truncate">
              Riwayat
            </span>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-[var(--ink-3)] shrink-0" />
        </button>
      </div>

      {/* Search + Category & Status Dropdowns */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--ink-3)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Cari alat atau pemilik..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input input-icon input-clear"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Select
            value={categoryFilter}
            onChange={(v) => setCategoryFilter(v as 'ALL' | EquipmentCategory)}
            ariaLabel="Filter kategori alat"
            options={[
              { value: 'ALL', label: 'Semua Kategori' },
              ...EQUIPMENT_CATEGORIES.map((cat) => ({
                value: cat,
                label: EQUIPMENT_CATEGORY_LABEL[cat],
              })),
            ]}
          />

          <Select
            value={statusFilter}
            onChange={(v) => setStatusFilter(v as 'ALL' | EquipmentStatus)}
            ariaLabel="Filter status alat"
            options={[
              { value: 'ALL', label: `Semua Status (${store.equipment.length})` },
              { value: 'DI_SEKRE', label: `Di Sekre (${diSekreCount})` },
              { value: 'DIPINJAM', label: `Dipinjam (${dipinjamCount})` },
            ]}
          />
        </div>
      </div>

      {/* Equipment Cards */}
      <div className="grid gap-2 lg:grid-cols-2 stagger">
        {store.equipment.length === 0 ? (
          <button onClick={() => setShowAddModal(true)} className="empty-drop lg:col-span-2">
            + Tambah alat pertama
          </button>
        ) : items.length === 0 ? (
          <div className="card-flat px-5 py-8 text-center space-y-3 lg:col-span-2">
            <p className="text-[13px] font-semibold text-[var(--ink-2)]">Alat tidak ditemukan</p>
            {hasActiveFilter && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setCategoryFilter('ALL');
                  setStatusFilter('ALL');
                }}
                className="btn btn-secondary btn-sm"
              >
                Reset Filter
              </button>
            )}
          </div>
        ) : (
          items.map((eq) => {
            const status = store.getEquipmentStatus(eq.id);
            const statusMeta = EQUIPMENT_STATUS_META[status];
            const booking = store.getEquipmentBooking(eq.id);
            return (
              <button
                key={eq.id}
                onClick={() => onSelectEquipment(eq.id)}
                className={`card-modern w-full p-3.5 flex items-center justify-between gap-3 text-left group active:scale-[0.99] ${
                  status === 'DI_SEKRE' ? 'tone-green' : 'tone-amber'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="tile">
                    <EquipmentCategoryIcon cat={eq.category} className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[var(--ink)] truncate">
                      {eq.name}
                    </p>
                    <p className="text-[12px] text-[var(--ink-3)] truncate mt-0.5">{eq.ownerName}</p>
                    {booking && <p className="equipment-booking-note">{status === 'DIBOOKING' ? 'Dibooking' : 'Booking berikutnya'} · {formatDateTimeId(booking.startAt)}–{formatDateTimeId(booking.endAt)}</p>}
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

      {showAddModal && (
        <AddEquipmentModal store={store} onClose={() => setShowAddModal(false)} />
      )}
    </div>
  );
};

const AddEquipmentModal: React.FC<{ store: AppStore; onClose: () => void }> = ({
  store,
  onClose: onDismiss,
}) => {
  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerContact, setOwnerContact] = useState('');
  const [category, setCategory] = useState<EquipmentCategory>('CAMERA');
  const [accessoriesList, setAccessoriesList] = useState('');

  const { close: onClose, complete, dialogProps } = useModalMotion(onDismiss);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !ownerName.trim()) return;
    store.addEquipment({
      name: name.trim(),
      ownerName: ownerName.trim(),
      ownerContact: ownerContact.trim() || undefined,
      category,
      accessoriesList: accessoriesList.trim() || undefined,
    });
    complete();
  };

  return (
    <dialog {...dialogProps} className="animated-modal modal-shell" aria-label="Tambah alat">
      <div className="modal-sheet">
        <div className="modal-head">
          <h3 className="text-[15px] font-semibold text-[var(--ink)]">Tambah Alat Baru</h3>
          <button onClick={onClose} aria-label="Tutup" className="modal-x">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <div>
            <label className="field-label">Nama Alat *</label>
            <input
              type="text"
              required
              autoFocus
              placeholder="Canon EOS R50 / Tripod"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="field-label">Pemilik *</label>
              <input
                type="text"
                required
                placeholder="Panitia / Kak Budi"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label className="field-label">Kategori</label>
              <Select
                value={category}
                onChange={(v) => setCategory(v as EquipmentCategory)}
                ariaLabel="Kategori alat"
                options={Object.entries(EQUIPMENT_CATEGORY_LABEL).map(([k, v]) => ({
                  value: k,
                  label: v,
                }))}
              />
            </div>
          </div>

          <div>
            <label className="field-label">Kontak WA Pemilik</label>
            <input
              type="text"
              placeholder="08xx-xxxx-xxxx"
              value={ownerContact}
              onChange={(e) => setOwnerContact(e.target.value)}
              className="input"
            />
          </div>

          <div>
            <label className="field-label">Kelengkapan</label>
            <input
              type="text"
              placeholder="2 baterai, charger, SD card, tas"
              value={accessoriesList}
              onChange={(e) => setAccessoriesList(e.target.value)}
              className="input"
            />
          </div>

          <div className="pt-1 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="btn btn-ghost">
              Batal
            </button>
            <button type="submit" className="btn btn-primary">
              Simpan
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
};
