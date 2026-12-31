import { useModalMotion } from './useModalMotion';
import React, { useRef, useState } from 'react';
import { Eye, EyeOff, Lock, X } from 'lucide-react';
import { Subdivision } from '../types';
import { SUBDIVISION_META } from '../utils/labels';
import { SubdivisionIcon } from './DomainIcons';

interface SubdivisionLockModalProps {
  subdivision: Subdivision;
  onVerify: (password: string) => boolean;
  onSuccess: () => void;
  onClose: () => void;
}

export const SubdivisionLockModal: React.FC<SubdivisionLockModalProps> = ({
  subdivision,
  onVerify,
  onSuccess,
  onClose: onDismiss,
}) => {
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState(false);

  const meta = SUBDIVISION_META[subdivision];

  const granted = useRef(false);
  const { close: onClose, complete, dialogProps } = useModalMotion(() => { if (granted.current) onSuccess(); else onDismiss(); });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onVerify(password)) {
      granted.current = true;
      complete();
    } else {
      setError(true);
    }
  };

  return (
    <dialog {...dialogProps} className="animated-modal modal-shell modal-shell-narrow" aria-label="Akses subdivisi">
      <div className="modal-sheet narrow">
        <div className="modal-head">
          <div className="flex items-center gap-2.5">
            <span className={`tile tile-sm ${meta.tone}`}>
              <SubdivisionIcon sub={subdivision} className="w-4 h-4" />
            </span>
            <h3 className="text-[15px] font-semibold text-[var(--ink)]">
              Akses {meta.label}
            </h3>
          </div>
          <button onClick={onClose} aria-label="Tutup" className="modal-x">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <div>
            <label className="field-label">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[var(--ink-3)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPwd ? 'text' : 'password'}
                required
                autoFocus
                placeholder="Masukkan password..."
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(false);
                }}
                className={`input input-icon input-clear ${error ? 'input-error' : ''}`}
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                aria-label={showPwd ? 'Sembunyikan password' : 'Tampilkan password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--ink-3)] hover:text-[var(--ink)] cursor-pointer"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {error && (
              <p className="mt-1.5 text-[12px] font-semibold text-[var(--crit-ink)]">
                Password salah, coba lagi.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="btn btn-ghost">
              Batal
            </button>
            <button type="submit" className="btn btn-primary">
              Masuk
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
};
