import { useModalMotion } from './useModalMotion';
import React, { useState } from 'react';
import { X } from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { LinkKind, LinkSection } from '../types';
import { detectLinkKind, LINK_KIND_META, SUBDIVISION_META } from '../utils/labels';
import { LinkKindIcon } from './DomainIcons';

interface AddLinkModalProps {
  store: AppStore;
  section: LinkSection;
  onClose: () => void;
}

export const AddLinkModal: React.FC<AddLinkModalProps> = ({ store, section, onClose: onDismiss }) => {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [manualKind, setManualKind] = useState<LinkKind | null>(null);

  const detectedKind = manualKind ?? detectLinkKind(url);
  const sectionLabel =
    section === 'JUNDAN'
      ? 'Arsip Organizer'
      : section === 'UMUM'
        ? 'Info & Agenda'
        : section === 'ALL_DDD' ? 'All DDD'
        : SUBDIVISION_META[section].label;

  const { close: onClose, complete, dialogProps } = useModalMotion(onDismiss);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !url.trim()) return;
    store.addLink({
      section,
      title: title.trim(),
      url: url.trim(),
      kind: detectedKind,
    });
    complete();
  };

  return (
    <dialog {...dialogProps} className="animated-modal modal-shell" aria-label="Tambah tautan">
      <div className="modal-sheet">
        <div className="modal-head">
          <div className="flex items-center gap-2 min-w-0">
            <h3 className="text-[15px] font-semibold text-[var(--ink)]">Tambah Link</h3>
            <span className="tag" data-tone="info">
              {sectionLabel}
            </span>
          </div>
          <button onClick={onClose} aria-label="Tutup" className="modal-x">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <div>
            <label className="field-label">Judul *</label>
            <input
              type="text"
              required
              autoFocus
              placeholder="Brief Poster Opreg / Sheet Progres"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input"
            />
          </div>

          <div>
            <label className="field-label">
              URL (Docs / Sheets / Drive / Figma) *
            </label>
            <input
              type="text"
              required
              placeholder="https://docs.google.com/..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="input"
            />
          </div>

          <div>
            <label className="field-label">Ikon</label>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(LINK_KIND_META) as LinkKind[]).map((k) => {
                const active = detectedKind === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setManualKind(k)}
                    className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                  >
                    <LinkKindIcon kind={k} className="w-3.5 h-3.5" />
                    {LINK_KIND_META[k].label}
                  </button>
                );
              })}
            </div>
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
