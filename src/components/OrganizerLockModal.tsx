import { useModalMotion } from './useModalMotion';
import React, { useState } from 'react';
import { Eye, EyeOff, Lock, LogOut, ShieldCheck, X } from 'lucide-react';

interface OrganizerLockModalProps {
  isOrganizer: boolean;
  onVerify: (password: string) => boolean;
  onLogout: () => void;
  onClose: () => void;
}

export const OrganizerLockModal: React.FC<OrganizerLockModalProps> = ({
  isOrganizer,
  onVerify,
  onLogout,
  onClose: onDismiss,
}) => {
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState(false);

  const { close: onClose, complete, dialogProps } = useModalMotion(onDismiss);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onVerify(password)) {
      complete();
    } else {
      setError(true);
    }
  };

  return (
    <dialog {...dialogProps} className="animated-modal modal-shell modal-shell-narrow" aria-label="Akses organizer">
      <div className="modal-sheet narrow">
        <div className="modal-head">
          <div className="flex items-center gap-2.5">
            <span className="tile tile-sm tone-amber">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <h3 className="text-[15px] font-semibold text-[var(--ink)]">
              {isOrganizer ? 'Mode Organizer' : 'Akses Organizer'}
            </h3>
          </div>
          <button onClick={onClose} aria-label="Tutup" className="modal-x">
            <X className="w-5 h-5" />
          </button>
        </div>

        {isOrganizer ? (
          <div className="modal-body">
            <div className="alert-banner flex items-center gap-2.5" data-tone="good">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              Organizer aktif di perangkat ini.
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  complete();
                }}
                className="btn btn-danger-soft"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
              <button type="button" onClick={onClose} className="btn btn-primary">
                Tutup
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="modal-body">
            <div>
              <label className="field-label">Password Organizer</label>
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
        )}
      </div>
    </dialog>
  );
};
