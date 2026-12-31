import { useModalMotion } from './useModalMotion';
import { useEffect, useRef, useState } from 'react';
import { Download, RefreshCw, Share, Smartphone, X } from 'lucide-react';
import { applyPwaUpdate, getPwaState, installPwa, subscribePwa } from '../lib/pwa';

export function PwaControls() {
  const [state, setState] = useState(getPwaState);
  const [guide, setGuide] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  useEffect(() => {
    setState(getPwaState());
    return subscribePwa(() => setState(getPwaState()));
  }, []);
  const motion = useModalMotion(() => { setGuide(false); trigger.current?.focus(); }, { open: guide });
  const close = motion.close;
  return <>
    {!state.installed && <button ref={trigger} type="button" className="pwa-install-button" aria-label="Pasang aplikasi DDD Hub" title="Pasang aplikasi DDD Hub" onClick={async () => { if (await installPwa() === 'manual') setGuide(true); }}><Smartphone size={18} /><span>Pasang app</span></button>}
    {state.hasUpdate && <div className="pwa-update" role="status"><span>Versi baru DDD Hub tersedia.</span><button type="button" onClick={applyPwaUpdate}><RefreshCw size={15} />Perbarui</button></div>}
    {guide && <dialog {...motion.dialogProps} className="daily-dialog pwa-dialog animated-modal" aria-labelledby="pwa-title">
      <div className="game-title-row"><span className="eyebrow">DDD HUB DI HOME SCREEN</span><button type="button" className="icon-btn" aria-label="Tutup panduan pemasangan" onClick={close}><X size={18} /></button></div>
      <img className="pwa-guide-icon" src="/icons/icon-192.png" alt="Logo DDD" />
      <h2 id="pwa-title">Tinggal tap, langsung buka.</h2>
      {!window.isSecureContext ? <p>Buka website DDD melalui tautan HTTPS untuk memasang aplikasi dan memakai kamera.</p> : ios ? <ol className="pwa-steps"><li>Buka website ini di Safari.</li><li>Tekan <Share size={16} /> <strong>Bagikan</strong>.</li><li>Pilih <strong>Tambahkan ke Layar Utama</strong>, lalu konfirmasi <strong>Tambah</strong>.</li></ol> : <ol className="pwa-steps"><li>Buka menu browser <strong>⋮</strong> atau ikon instal di bilah alamat.</li><li>Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke Layar Utama</strong>.</li><li>Konfirmasi pemasangan. Ikon DDD Hub akan muncul di perangkatmu.</li></ol>}
      <p className="pwa-guide-note">Login, absen, dan foto terbaru tetap memerlukan internet.</p>
      {state.canPrompt && <button type="button" className="daily-play game-submit" onClick={async () => { if (await installPwa() === 'accepted') close(); }}><Download size={17} />Pasang DDD Hub</button>}
    </dialog>}
  </>;
}
