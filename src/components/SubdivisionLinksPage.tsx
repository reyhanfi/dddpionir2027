import { ConfirmDialog } from './ConfirmDialog';
import { canAddLinkSection } from '../utils/access';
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
import { useAccount } from '../store/AccountContext';
import { AppStore } from '../store/useAppStore';
import { HubLink, LinkKind, LinkSection } from '../types';
import { LINK_KIND_META, SUBDIVISION_META } from '../utils/labels';
import { AddLinkModal } from './AddLinkModal';
import { LinkKindIcon, SubdivisionIcon } from './DomainIcons';
import { Select } from './Select';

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
  const account = useAccount();
  const canAdd = canAddLinkSection(account.profile, section);
  const [showAddModal, setShowAddModal] = useState(false);
  const [deletingLink, setDeletingLink] = useState<HubLink | null>(null);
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
  const isAllDdd = section === 'ALL_DDD';
  const title = isJundan
    ? 'Tautan'
    : isUmum
      ? 'Info & Agenda Umum'
      : isAllDdd ? 'All DDD'
      : SUBDIVISION_META[section].label;
  const tone = isJundan ? 'tone-amber' : isUmum || isAllDdd ? 'tone-green' : SUBDIVISION_META[section].tone;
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
          {canAdd && <button onClick={() => setShowAddModal(true)} className="btn btn-primary">
            <Plus className="w-3.5 h-3.5" />
            Tambah Link
          </button>}
        </div>
      </div>

      {/* Section Header */}
      <div className={`card-flat p-4 flex items-center gap-3 ${tone}`}>
        <span className="tile tile-lg">
          {isJundan ? (
            <Archive className="w-5 h-5" />
          ) : isUmum || isAllDdd ? (
            <FolderKanban className="w-5 h-5" />
          ) : (
            <SubdivisionIcon sub={section} className="w-5 h-5" />
          )}
        </span>
        <div className="min-w-0">
          <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--ink)] leading-tight">
            {title}
          </h2>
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

        <Select
          value={kindFilter}
          onChange={(v) => setKindFilter(v as 'ALL' | LinkKind)}
          ariaLabel="Filter jenis dokumen"
          className="w-[148px] shrink-0"
          options={[
            { value: 'ALL', label: 'Semua Jenis' },
            ...LINK_KINDS.map((kind) => ({
              value: kind,
              label: LINK_KIND_META[kind].label,
            })),
          ]}
        />
      </div>

      {/* Links List */}
      <div className="grid gap-2 sm:grid-cols-2 stagger">
        {sectionItems.length === 0 && !canAdd ? <div className="card-flat px-5 py-8 text-center text-[13px] sm:col-span-2">Belum ada info atau agenda yang dibagikan.</div> : sectionItems.length === 0 ? (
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
              onDelete={() => setDeletingLink(item)}
            />
          ))
        )}
      </div>

      {deletingLink && <ConfirmDialog title="Hapus tautan?" message={`Tautan ${deletingLink.title} akan dihapus dari bagian ini.`} confirmLabel="Ya, hapus tautan" onConfirm={() => store.deleteLink(deletingLink.id)} onClose={() => setDeletingLink(null)} />}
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
