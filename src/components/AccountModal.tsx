import { useModalMotion } from './useModalMotion';
import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAccount } from '../store/AccountContext';
import { authFeedback } from '../utils/authFeedback';
import { Subdivision } from '../types';
import { SUBDIVISIONS, SUBDIVISION_META } from '../utils/labels';

export function AccountModal() {
  const account = useAccount();
  const [register, setRegister] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [repeatPassword, setRepeatPassword] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const recovery = account.passwordRecovery;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState(account.profile?.name ?? '');
  const [subdivision, setSubdivision] = useState<Subdivision | ''>(account.profile?.subdivision ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const motion = useModalMotion(() => {
    account.setShowAccount(false);
    setPassword(''); setEmail(''); setError(''); setNotice(''); setRegister(false); setForgot(false); setPasswordVisible(false); setRepeatPassword('');
  }, { open: account.showAccount, blocked: busy });
  useEffect(() => {
    if (account.profile) { setName(account.profile.name); setSubdivision(account.profile.subdivision); }
  }, [account.profile?.id, account.profile?.name, account.profile?.subdivision]);
  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);
  useEffect(() => { if (!cooldown) return; const timer = window.setTimeout(() => setCooldown(n => Math.max(0, n - 1)), 1000); return () => window.clearTimeout(timer); }, [cooldown]);
  const resend = async () => {
    if (!supabase || busy || cooldown) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError('Isi email yang valid sebelum mengirim konfirmasi.'); return; }
    setBusy(true); setError(''); setCooldown(60);
    try { const result = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: window.location.origin } });
      if (result.error) throw result.error;
      setNotice('Jika akun memerlukan konfirmasi, email baru akan dikirim. Periksa Kotak Masuk dan Spam.');
    } catch (err) { setError(authFeedback(err)); } finally { setBusy(false); }
  };
  const close = motion.close;
  return <dialog {...motion.dialogProps} className="daily-dialog account-dialog animated-modal" aria-labelledby="account-title">
    <div className="game-title-row"><h2 id="account-title">{recovery ? 'Buat kata sandi baru' : account.user ? 'Profil kamu' : forgot ? 'Pulihkan akun' : register ? 'Daftar akun' : 'Masuk'}</h2><button className="icon-btn" aria-label="Tutup akun" disabled={busy} onClick={close}><X size={18} /></button></div>
    {!supabase ? <p className="game-message">Login tersedia setelah Supabase dihubungkan. Hubungi pengelola untuk menyiapkan layanan akun.</p> : account.loading ? <p>Memuat profil…</p> : <form onSubmit={async event => {
      event.preventDefault(); setError(''); setNotice('');
      if (recovery && password !== repeatPassword) { setError('Kedua kata sandi belum sama. Periksa kembali.'); return; }
      if (!account.user && (register || forgot) && cooldown) { setError(`Tunggu ${cooldown} detik sebelum meminta email lagi.`); return; }
      setBusy(true);
      try {
        if (!supabase) throw new Error('Supabase belum terhubung.');
        if (recovery) {
          const result = await supabase.auth.updateUser({ password });
          if (result.error) throw result.error;
          account.finishPasswordRecovery(); setPassword(''); setRepeatPassword(''); setNotice('Kata sandi diperbarui. Akunmu sudah masuk.');
        } else if (account.user) { await account.saveProfile(name, subdivision as Subdivision); setNotice('Perubahan profil tersimpan.'); }
        else if (forgot) {
          setCooldown(60);
          const result = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
          if (result.error) throw result.error;
          setNotice('Jika email terdaftar, tautan pemulihan akan dikirim. Periksa Kotak Masuk dan Spam.');
        }
        else if (register) {
          setCooldown(60);
          const result = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim(), subdivision }, emailRedirectTo: window.location.origin } });
          if (result.error) throw result.error;
          if (result.data.session) account.setShowAccount(false);
          else setNotice('Cek email untuk konfirmasi akun. Setelah dikonfirmasi, kembali ke sini dan masuk.');
        } else {
          const result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
          if (result.error) throw result.error;
          account.setShowAccount(false);
        }
      } catch (err) { setError(account.user && !recovery && err instanceof Error ? err.message : authFeedback(err)); }
      finally { setBusy(false); }
    }}>
      {account.user && !recovery && <p className="account-email">Email: {account.user.email}</p>}
      {!recovery && (register || account.user) && <>
        <label className="game-name">Nama<input required maxLength={40} value={name} onChange={event => setName(event.target.value)} disabled={busy} autoComplete="nickname" /></label>
        <label className="game-name">Subdivisi<select required aria-label="Subdivisi akun" value={subdivision} onChange={event => setSubdivision(event.target.value as Subdivision)} disabled={busy || Boolean(account.profile)}><option value="">Pilih subdivisi</option>{SUBDIVISIONS.filter(sub => sub !== 'INTERNAL' || account.profile?.subdivision === 'INTERNAL').map(sub => <option key={sub} value={sub}>{SUBDIVISION_META[sub].label}</option>)}</select>{account.profile && <small>Perubahan subdivisi melalui admin.</small>}</label>
      </>}
      {!account.user && !recovery && <label className="game-name">Email<input type="email" required value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" disabled={busy} /></label>}
      {(recovery || (!account.user && !forgot)) && <>
        <label className="game-name">{recovery ? 'Kata sandi baru' : 'Kata sandi'}<span className="password-input"><input type={passwordVisible ? 'text' : 'password'} required minLength={8} value={password} onChange={event => setPassword(event.target.value)} autoComplete={register || recovery ? 'new-password' : 'current-password'} disabled={busy} /><button type="button" aria-label={passwordVisible ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'} aria-pressed={passwordVisible} onClick={() => setPasswordVisible(v => !v)}>{passwordVisible ? <EyeOff size={18} /> : <Eye size={18} />}</button></span>{(register || recovery) && <small>Minimal 8 karakter.</small>}</label>
        {recovery && <label className="game-name">Ulangi kata sandi baru<input type={passwordVisible ? 'text' : 'password'} required minLength={8} value={repeatPassword} onChange={event => setRepeatPassword(event.target.value)} autoComplete="new-password" disabled={busy} /></label>}
      </>}
      {(error || account.error) && <p ref={errorRef} tabIndex={-1} className="game-message" role="alert">{error || account.error}</p>}
      {notice && <p className="account-notice" role="status">{notice}</p>}
      <button className="daily-play game-submit" disabled={busy || (!account.user && (register || forgot) && cooldown > 0)}>{busy ? 'Memproses…' : recovery ? 'Simpan kata sandi baru' : forgot ? 'Kirim tautan pemulihan' : account.user ? 'Simpan profil' : register ? 'Daftar akun' : 'Masuk'}</button>
      {!account.user && !recovery && <>
        {cooldown > 0 && <p className="field-hint" role="status">Permintaan email berikutnya dalam {cooldown} detik. Batas layanan tetap berlaku.</p>}
        {!register && !forgot && <button type="button" className="account-switch" disabled={busy} onClick={() => { setForgot(true); setPassword(''); setPasswordVisible(false); setError(''); setNotice(''); }}>Lupa kata sandi?</button>}
        {!forgot && <button type="button" className="account-switch" disabled={busy || cooldown > 0} onClick={() => void resend()}>Kirim ulang konfirmasi email</button>}
      </>}
      {!account.user && !recovery && <button className="account-switch" type="button" disabled={busy} onClick={() => { if (forgot) setForgot(false); else setRegister(value => !value); setError(''); setNotice(''); setPassword(''); }}>{forgot ? 'Kembali ke masuk' : register ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}</button>}
      {account.user && !recovery && <button type="button" className="account-switch" disabled={busy} onClick={async () => { setBusy(true); try { await account.logout(); } catch (err) { setError(err instanceof Error ? err.message : 'Gagal keluar.'); } finally { setBusy(false); } }}>Keluar dari akun</button>}
    </form>}
  </dialog>;
}
