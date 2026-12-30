import React, { useState } from 'react';
import {
  Archive,
  ArrowLeft,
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
  const tone = isJundan ? 'tone-amber' : isUmum ? 'tone-green' : SUBDIVISION_META[section].tone;
  const hasActiveFilter = kindFilter !== 'ALL' || Boolean(searchQuery.trim());

  return (
    <div key={`links-${section}`} className="space-y-4">
      {/* Top Back Bar */}
      <div className="flex items-center justify-between gap-2">
        <button onClick={onBack} className="btn btn-secondary">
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
              aria-label="Kunci akses"
              className="icon-btn danger"
            >
              <Lock className="w-4 h-4" />
            </button>
          )}

          <button onClick={() => setShowAddModal(true)} className="btn btn-primary">
            <Plus className="w-3.5 h-3.5" />
            Tambah Link
          </button>
        </div>
      </div>

      {/* Section Header */}
      <div className={`card-flat p-4 flex items-center gap-3 ${tone}`}>
        <span className="tile tile-lg">
          {isJundan ? (
            <Archive className="w-5 h-5" />
          ) : isUmum ? (
            <FolderKanban className="w-5 h-5" />
          ) : (
            <SubdivisionIcon sub={section} className="w-5 h-5" />
          )}
        </span>
        <div className="min-w-0">
          <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--ink)] leading-tight">
            {title}
          </h2>
          <p className="text-[12px] text-[var(--ink-3)] mt-0.5">
            {sectionItems.length} link tersimpan
          </p>
        </div>
      </div>

      {store.syncError && (
        <div className="alert-banner" data-tone="crit">
          {store.syncError}
        </div>
      )}

      {/* Search & Document Type Dropdown */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[var(--ink-3)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Cari link..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input input-icon input-clear"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus pencarian"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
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
            className="select"
          >
            <option value="ALL">Semua Jenis</option>
            {LINK_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {LINK_KIND_META[kind].label}
              </option>
            ))}
          </select>
          <svg
            className="w-3 h-3 text-[var(--ink-3)] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
            viewBox="0 0 12 12"
            fill="none"
            aria-hidden
          >
            <path d="M2.5 4.5L6 8l3.5-3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </div>

      {/* Links List */}
      <div className="grid gap-2 sm:grid-cols-2 stagger">
        {sectionItems.length === 0 ? (
          <button onClick={() => setShowAddModal(true)} className="empty-drop sm:col-span-2">
            + Tambah link pertama
          </button>
        ) : filteredItems.length === 0 ? (
          <div className="card-flat px-5 py-8 text-center space-y-3 sm:col-span-2">
            <p className="text-[13px] font-semibold text-[var(--ink-2)]">Link tidak ditemukan</p>
            {hasActiveFilter && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setKindFilter('ALL');
                }}
                className="btn btn-secondary btn-sm"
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
    <div className={`card-modern p-3 flex items-center gap-2.5 group ${kindMeta.tone}`}>
      <a
        href={item.url}
        target="_blank"
        rel="noreferrer"
        className="flex items-center gap-3 flex-1 min-w-0"
      >
        <span className="tile">
          <LinkKindIcon kind={item.kind} className="w-4 h-4" />
        </span>
        <span className="flex items-center gap-1.5 min-w-0 flex-1">
          <span className="block text-[14px] font-semibold text-[var(--ink)] truncate">
            {item.title}
          </span>
          <ExternalLink className="w-3.5 h-3.5 text-[var(--ink-3)] shrink-0" />
        </span>
      </a>

      {canDelete && (
        <button
          type="button"
          onClick={onDelete}
          title="Hapus link"
          aria-label={`Hapus link ${item.title}`}
          className="icon-btn sm ghost danger"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
