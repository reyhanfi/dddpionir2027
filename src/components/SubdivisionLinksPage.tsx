import React, { useState } from 'react';
import {
  Archive,
  ArrowLeft,
  ChevronDown,
  ExternalLink,
  FolderKanban,
  Lock,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { HubLink, LinkKind, LinkSection } from '../types';
import { LINK_KIND_META, SUBDIVISION_META } from '../utils/labels';
import { AddLinkModal } from './AddLinkModal';
import { LinkKindIcon, SubdivisionIcon } from './DomainIcons';

interface SubdivisionLinksPageProps {
  store: AppStore;
  section: LinkSection;
  onBack: () => void;
}

const LINK_KINDS = Object.keys(LINK_KIND_META) as LinkKind[];

export const SubdivisionLinksPage: React.FC<SubdivisionLinksPageProps> = ({
  store,
  section,
  onBack,
}) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'ALL' | LinkKind>('ALL');

  const sectionItems = store.links.filter((l) => l.section === section);
  const filteredItems = sectionItems.filter((l) => {
    if (kindFilter !== 'ALL' && l.kind !== kindFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      if (!l.title.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const isJundan = section === 'JUNDAN';
  const isUmum = section === 'UMUM';
  const isSubdivision = !isJundan && !isUmum;
  const title = isJundan
    ? 'jundan'
    : isUmum
      ? 'Info & Agenda'
      : SUBDIVISION_META[section].label;
  const hasActiveFilter = kindFilter !== 'ALL' || Boolean(searchQuery.trim());

  return (
    <div className="space-y-3.5">
      {/* Top Back Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-200/80 text-xs font-bold text-zinc-700 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Beranda
        </button>

        <div className="flex items-center gap-1.5">
          {isSubdivision && !store.isOrganizer && (
            <button
              onClick={() => {
                store.lockSubdivision(section);
                onBack();
              }}
              title="Kunci Akses"
              className="p-2 rounded-xl bg-white hover:bg-rose-50 border border-zinc-200/80 text-zinc-600 hover:text-rose-600 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Link
          </button>
        </div>
      </div>

      {/* Section Title Card */}
      <div className="card-modern rounded-3xl p-4 flex items-center gap-3">
        <div
          className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
            isJundan
              ? 'bg-amber-500/14 text-amber-600'
              : isUmum
                ? 'bg-zinc-950 text-indigo-300'
                : SUBDIVISION_META[section].iconBg
          }`}
        >
          {isJundan ? (
            <Archive className="w-5 h-5" />
          ) : isUmum ? (
            <FolderKanban className="w-5 h-5" />
          ) : (
            <SubdivisionIcon sub={section} className="w-5 h-5" />
          )}
        </div>
        <h2 className="text-base font-extrabold text-zinc-950 leading-tight">{title}</h2>
      </div>

      {store.syncError && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
          {store.syncError}
        </div>
      )}

      {/* Search & Document Type Dropdown */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari link..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-2xl bg-white border border-zinc-200/90 pl-10 pr-8 py-2.5 text-sm placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-lg text-zinc-400 hover:text-zinc-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="relative shrink-0">
          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as 'ALL' | LinkKind)}
            aria-label="Filter jenis dokumen"
            className="appearance-none rounded-2xl bg-white border border-zinc-200/90 pl-3.5 pr-8 py-2.5 text-xs font-bold text-zinc-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
          >
            <option value="ALL">Semua Jenis</option>
            {LINK_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {LINK_KIND_META[kind].label}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-zinc-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
        </div>
      </div>

      {/* Links List */}
      <div className="space-y-2">
        {sectionItems.length === 0 ? (
          <button
            onClick={() => setShowAddModal(true)}
            className="w-full py-10 rounded-3xl border-2 border-dashed border-zinc-200 hover:border-zinc-300 bg-white/60 text-xs font-bold text-zinc-400 hover:text-zinc-700 transition-colors cursor-pointer"
          >
            + Tambah link pertama
          </button>
        ) : filteredItems.length === 0 ? (
          <div className="card-modern rounded-2xl p-8 text-center space-y-2">
            <p className="text-xs font-bold text-zinc-500">Link tidak ditemukan</p>
            {hasActiveFilter && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setKindFilter('ALL');
                }}
                className="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold cursor-pointer"
              >
                Reset Filter
              </button>
            )}
          </div>
        ) : (
          filteredItems.map((item) => (
            <LinkCard
              key={item.id}
              item={item}
              canDelete={store.isOrganizer}
              onDelete={() => store.deleteLink(item.id)}
            />
          ))
        )}
      </div>

      {showAddModal && (
        <AddLinkModal
          store={store}
          section={section}
          onClose={() => setShowAddModal(false)}
        />
      )}
    </div>
  );
};

const LinkCard: React.FC<{
  item: HubLink;
  canDelete: boolean;
  onDelete: () => void;
}> = ({ item, canDelete, onDelete }) => {
  const kindMeta = LINK_KIND_META[item.kind];

  return (
    <div className="card-modern rounded-2xl p-3 flex items-center gap-2.5 group transition-all">
      <a
        href={item.url}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-3 flex-1 min-w-0"
      >
        <div
          className={`w-10 h-10 rounded-xl ${kindMeta.iconBg} flex items-center justify-center shrink-0`}
        >
          <LinkKindIcon kind={item.kind} className="w-4 h-4" />
        </div>
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <p className="text-sm font-bold text-zinc-900 truncate group-hover:text-indigo-600 transition-colors">
            {item.title}
          </p>
          <ExternalLink className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
        </div>
      </a>

      {canDelete && (
        <button
          type="button"
          onClick={onDelete}
          title="Hapus link"
          className="p-1.5 rounded-lg text-zinc-300 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
