import React, { useState } from 'react';
import {
  ArrowLeft,
  CalendarRange,
  ChevronDown,
  ChevronRight,
  History,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { EquipmentCategory, EquipmentStatus } from '../types';
import {
  EQUIPMENT_CATEGORY_LABEL,
  EQUIPMENT_STATUS_META,
} from '../utils/labels';
import { EquipmentCategoryIcon } from './DomainIcons';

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
  const dipinjamCount = store.equipment.length - diSekreCount;
  const hasActiveFilter =
    statusFilter !== 'ALL' || categoryFilter !== 'ALL' || Boolean(searchQuery.trim());

  return (
    <div className="space-y-3.5">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-200/80 text-xs font-bold text-zinc-700 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Beranda
        </button>

        <button
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-bold shadow-xs cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Tambah Alat
        </button>
      </div>

      {/* Title */}
      <div>
        <h2 className="text-lg font-extrabold text-zinc-950 leading-tight">List Alat</h2>
        <p className="text-xs text-zinc-400 font-medium mt-0.5">
          {diSekreCount} di sekre · {dipinjamCount} dipinjam
        </p>
      </div>

      {/* Branch Buttons: Booking Timeline & Riwayat */}
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={onOpenBooking}
          className="card-modern rounded-2xl p-3 flex items-center justify-between gap-2 text-left group active:scale-[0.99] transition-all cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-500/12 text-indigo-600 flex items-center justify-center shrink-0">
              <CalendarRange className="w-4 h-4" />
            </div>
            <span className="text-xs font-extrabold text-zinc-900 truncate group-hover:text-indigo-600">
              Booking Alat
            </span>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
        </button>

        <button
          onClick={onOpenHistory}
          className="card-modern rounded-2xl p-3 flex items-center justify-between gap-2 text-left group active:scale-[0.99] transition-all cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0">
              <History className="w-4 h-4" />
            </div>
            <span className="text-xs font-extrabold text-zinc-900 truncate group-hover:text-indigo-600">
              Riwayat
            </span>
          </div>
          <ChevronRight className="w-3.5 h-3.5 text-zinc-300 shrink-0" />
        </button>
      </div>

      {/* Search + Category & Status Dropdowns */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari alat atau pemilik..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-2xl bg-white border border-zinc-200/90 pl-10 pr-9 py-2.5 text-sm placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded-lg text-zinc-400 hover:text-zinc-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="relative">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | EquipmentCategory)}
              aria-label="Filter kategori alat"
              className="w-full appearance-none rounded-2xl bg-white border border-zinc-200/90 pl-3.5 pr-8 py-2.5 text-xs font-bold text-zinc-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="ALL">Semua Kategori</option>
              {EQUIPMENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {EQUIPMENT_CATEGORY_LABEL[cat]}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
          </div>

          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | EquipmentStatus)}
              aria-label="Filter status alat"
              className="w-full appearance-none rounded-2xl bg-white border border-zinc-200/90 pl-3.5 pr-8 py-2.5 text-xs font-bold text-zinc-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
            >
              <option value="ALL">Semua Status ({store.equipment.length})</option>
              <option value="DI_SEKRE">Di Sekre ({diSekreCount})</option>
              <option value="DIPINJAM">Dipinjam ({dipinjamCount})</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
          </div>
        </div>
      </div>

      {/* Equipment Cards */}
      <div className="space-y-2.5">
        {store.equipment.length === 0 ? (
          <button
            onClick={() => setShowAddModal(true)}
            className="w-full py-10 rounded-3xl border-2 border-dashed border-zinc-200 hover:border-zinc-300 bg-white/60 text-xs font-bold text-zinc-400 hover:text-zinc-700 transition-colors cursor-pointer"
          >
            + Tambah alat pertama
          </button>
        ) : items.length === 0 ? (
          <div className="card-modern rounded-2xl p-8 text-center space-y-2">
            <p className="text-xs font-bold text-zinc-500">Alat tidak ditemukan</p>
            {hasActiveFilter && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setCategoryFilter('ALL');
                  setStatusFilter('ALL');
                }}
                className="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold cursor-pointer"
              >
                Reset Filter
              </button>
            )}
          </div>
        ) : (
          items.map((eq) => {
            const status = store.getEquipmentStatus(eq.id);
            const statusMeta = EQUIPMENT_STATUS_META[status];
            return (
              <button
                key={eq.id}
                onClick={() => onSelectEquipment(eq.id)}
                className="w-full card-modern rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left group transition-all active:scale-[0.99] cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      status === 'DI_SEKRE'
                        ? 'bg-emerald-500/12 text-emerald-600'
                        : 'bg-amber-500/14 text-amber-600'
                    }`}
                  >
                    <EquipmentCategoryIcon cat={eq.category} className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-zinc-950 truncate group-hover:text-indigo-600 transition-colors">
                      {eq.name}
                    </p>
                    <p className="text-xs text-zinc-400 truncate mt-0.5">{eq.ownerName}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full ${statusMeta.badge}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                    {statusMeta.label}
                  </span>
                  <ChevronRight className="w-4 h-4 text-zinc-300 group-hover:text-zinc-600 transition-colors" />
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
  onClose,
}) => {
  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerContact, setOwnerContact] = useState('');
  const [category, setCategory] = useState<EquipmentCategory>('CAMERA');
  const [accessoriesList, setAccessoriesList] = useState('');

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
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between">
          <h3 className="font-extrabold text-zinc-950 text-sm">Tambah Alat Baru</h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">Nama Alat *</label>
            <input
              type="text"
              required
              autoFocus
              placeholder="Canon EOS R50 / Tripod"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">Pemilik *</label>
              <input
                type="text"
                required
                placeholder="Panitia / Kak Budi"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-zinc-700 mb-1">Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as EquipmentCategory)}
                className="w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
              >
                {Object.entries(EQUIPMENT_CATEGORY_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">Kontak WA Pemilik</label>
            <input
              type="text"
              placeholder="08xx-xxxx-xxxx"
              value={ownerContact}
              onChange={(e) => setOwnerContact(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">Kelengkapan</label>
            <input
              type="text"
              placeholder="2 baterai, charger, SD card, tas"
              value={accessoriesList}
              onChange={(e) => setAccessoriesList(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2 text-sm"
            />
          </div>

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
              className="px-5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-bold cursor-pointer"
            >
              Simpan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
