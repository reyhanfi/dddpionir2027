import React, { useState } from 'react';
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
  onClose,
}) => {
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [error, setError] = useState(false);

  const meta = SUBDIVISION_META[subdivision];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onVerify(password)) {
      onSuccess();
    } else {
      setError(true);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-xl ${meta.iconBg} flex items-center justify-center`}>
              <SubdivisionIcon sub={subdivision} className="w-4 h-4" />
            </div>
            <h3 className="font-extrabold text-zinc-950 text-sm">Akses {meta.label}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-zinc-700">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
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
                className={`w-full rounded-xl border pl-10 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                  error
                    ? 'border-rose-400 focus:ring-rose-200 bg-rose-50/40'
                    : 'border-zinc-200 focus:ring-indigo-500'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPwd((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {error && (
              <p className="text-xs font-semibold text-rose-600">Password salah, coba lagi.</p>
            )}
          </div>

          <div className="flex justify-end gap-2">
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
              Masuk
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
