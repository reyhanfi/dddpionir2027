import { useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useModalMotion } from './useModalMotion';

export function ConfirmDialog({ title, message, confirmLabel, onConfirm, onClose }: { title: string; message: string; confirmLabel: string; onConfirm: () => void | Promise<void>; onClose: (confirmed: boolean) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const confirmed = useRef(false);
  const motion = useModalMotion(() => onClose(confirmed.current), { blocked: busy });
  return <dialog {...motion.dialogProps} className="daily-dialog animated-modal confirm-dialog" aria-label={title}>
    <div className="game-title-row"><span className="confirm-icon"><AlertTriangle size={22} /></span><button type="button" className="icon-btn" disabled={busy} aria-label="Tutup konfirmasi" onClick={motion.close}><X size={19} /></button></div>
    <h2>{title}</h2><p>{message}</p>
    {error && <p className="game-message" role="alert">{error}</p>}
    <div className="confirm-actions"><button type="button" className="btn btn-secondary" disabled={busy} onClick={motion.close}>Kembali</button><button type="button" className="btn btn-primary" disabled={busy} onClick={async () => {
      setBusy(true); setError('');
      try { await onConfirm(); confirmed.current = true; motion.complete(); }
      catch (error) { setError(error instanceof Error ? error.message : 'Perubahan belum tersimpan. Coba lagi.'); setBusy(false); }
    }}>{busy ? 'Memproses…' : confirmLabel}</button></div>
  </dialog>;
}
