import { useModalMotion } from './useModalMotion';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAccount } from '../store/AccountContext';
import { Subdivision } from '../types';
import { SUBDIVISIONS, SUBDIVISION_META } from '../utils/labels';

export function AccountModal() {
  const account = useAccount();
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState(account.profile?.name ?? '');
  const [subdivision, setSubdivision] = useState<Subdivision | ''>(account.profile?.subdivision ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const motion = useModalMotion(() => {
    account.setShowAccount(false);
    setPassword(''); setEmail(''); setError(''); setNotice(''); setRegister(false);
  }, { open: account.showAccount, blocked: busy });
  useEffect(() => {
    if (account.profile) { setName(account.profile.name); setSubdivision(account.profile.subdivision); }
  }, [account.profile?.id, account.profile?.name, account.profile?.subdivision]);
  const close = motion.close;
  return <dialog {...motion.dialogProps} className="daily-dialog account-dialog animated-modal" aria-labelledby="account-title">
    <div className="game-title-row"><span className="eyebrow">AKUN DDD</span><button className="icon-btn" aria-label="Tutup akun" disabled={busy} onClick={close}><X size={18} /></button></div>
    <h2 id="account-title">{account.user ? 'Profil kamu' : register ? 'Kenalan dulu, yuk.' : 'Selamat datang lagi.'}</h2>
    {!account.user && <p>Satu akun untuk profil, katalog foto, dan streak di semua perangkat.</p>}
    {!supabase ? <p className="game-message">Login tersedia setelah Supabase dihubungkan. Saat ini website berjalan dalam mode lokal.</p> : account.loading ? <p>Memuat profil…</p> : <form onSubmit={async event => {
      event.preventDefault(); setError(''); setNotice(''); setBusy(true);
      try {
        if (!supabase) throw new Error('Supabase belum terhubung.');
        if (account.user) { await account.saveProfile(name, subdivision as Subdivision); account.setShowAccount(false); }
        else if (register) {
          const result = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim(), subdivision }, emailRedirectTo: window.location.origin } });
          if (result.error) throw new Error(result.error.message);
          if (result.data.session) account.setShowAccount(false);
          else setNotice('Cek email untuk konfirmasi akun. Setelah dikonfirmasi, kembali ke sini dan masuk.');
        } else {
          const result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
          if (result.error) throw new Error('Email atau kata sandi belum cocok, atau email belum dikonfirmasi.');
          account.setShowAccount(false);
        }
      } catch (err) { setError(err instanceof Error ? err.message : 'Akun belum bisa diproses. Coba lagi.'); }
      finally { setBusy(false); }
    }}>
      {account.user && <p className="account-email">Email: {account.user.email}</p>}
      {(register || account.user) && <>
        <label className="game-name">Nama<input required maxLength={40} value={name} onChange={event => setName(event.target.value)} disabled={busy} autoComplete="nickname" /></label>
        <label className="game-name">Subdivisi<select required aria-label="Subdivisi akun" value={subdivision} onChange={event => setSubdivision(event.target.value as Subdivision)} disabled={busy || Boolean(account.profile)}><option value="">Pilih subdivisi</option>{SUBDIVISIONS.filter(sub => sub !== 'INTERNAL' || account.profile?.subdivision === 'INTERNAL').map(sub => <option key={sub} value={sub}>{SUBDIVISION_META[sub].label}</option>)}</select>{account.profile && <small>Perubahan subdivisi melalui admin.</small>}</label>
      </>}
      {!account.user && <>
        <label className="game-name">Email<input type="email" required value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" disabled={busy} /></label>
        <label className="game-name">Kata sandi<input type="password" required minLength={8} value={password} onChange={event => setPassword(event.target.value)} autoComplete={register ? 'new-password' : 'current-password'} disabled={busy} /><small>Minimal 8 karakter.</small></label>
      </>}
      {(error || account.error) && <p className="game-message" role="alert">{error || account.error}</p>}
      {notice && <p className="account-notice" role="status">{notice}</p>}
      <button className="daily-play game-submit" disabled={busy}>{busy ? 'Memproses…' : account.user ? 'Simpan profil' : register ? 'Daftar akun' : 'Masuk'}</button>
      {!account.user && <button className="account-switch" type="button" disabled={busy} onClick={() => { setRegister(value => !value); setError(''); setNotice(''); }}>{register ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}</button>}
      {account.user && <button type="button" className="account-switch" disabled={busy} onClick={async () => { setBusy(true); try { await account.logout(); } catch (err) { setError(err instanceof Error ? err.message : 'Gagal keluar.'); } finally { setBusy(false); } }}>Keluar dari akun</button>}
    </form>}
  </dialog>;
}
