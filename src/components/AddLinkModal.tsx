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

export const AddLinkModal: React.FC<AddLinkModalProps> = ({ store, section, onClose }) => {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [manualKind, setManualKind] = useState<LinkKind | null>(null);

  const detectedKind = manualKind ?? detectLinkKind(url);
  const sectionLabel =
    section === 'JUNDAN'
      ? 'jundan'
      : section === 'UMUM'
        ? 'Info & Agenda'
        : SUBDIVISION_META[section].label;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !url.trim()) return;
    store.addLink({
      section,
      title: title.trim(),
      url: url.trim(),
      kind: detectedKind,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="font-extrabold text-zinc-950 text-sm">Tambah Link</h3>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-zinc-100 text-zinc-600">
              {sectionLabel}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">Judul *</label>
            <input
              type="text"
              required
              autoFocus
              placeholder="Brief Poster Opreg / Sheet Progres"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1">
              URL (Docs / Sheets / Drive / Figma) *
            </label>
            <input
              type="text"
              required
              placeholder="https://docs.google.com/..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1.5">Ikon</label>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(LINK_KIND_META) as LinkKind[]).map((k) => {
                const active = detectedKind === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setManualKind(k)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      active
                        ? 'bg-zinc-950 text-white border-zinc-950'
                        : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50'
                    }`}
                  >
                    <LinkKindIcon kind={k} className="w-3.5 h-3.5" />
                    {LINK_KIND_META[k].label}
                  </button>
                );
              })}
            </div>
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
