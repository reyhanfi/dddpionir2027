import { ArrowRight, LockKeyhole } from 'lucide-react';
import { useAccount } from '../store/AccountContext';
import { isSupabaseConfigured } from '../lib/supabase';
import { HeroCarousel } from './HeroCarousel';
import { PwaControls } from './PwaControls';
import { AccountModal } from './AccountModal';

export function AuthGate() {
  const account = useAccount();
  return <div className="auth-gate">
    <header className="auth-gate-header"><div className="auth-gate-brand"><img src="/media/ddd-logo.webp" width={45} height={45} alt="Logo DDD" /><span><strong>DDD Hub</strong><small>PIONIR 2027</small></span></div><PwaControls /></header>
    <main className="auth-gate-main">
      <section className="auth-gate-copy"><span className="auth-gate-lock"><LockKeyhole size={23} /></span><span className="eyebrow">Warung DDD Pionir 2027</span><h1>{account.user ? 'Lengkapi profilmu dulu.' : 'Selamat datang di DDD Hub.'}</h1><p>Masuk dengan akunmu untuk membuka dashboard, subdivisi, peminjaman alat, dan absen harian.</p>
        <button type="button" className="daily-play" disabled={account.loading || !isSupabaseConfigured} onClick={() => account.setShowAccount(true)}>{account.loading ? 'Menyiapkan akun…' : account.user ? 'Lengkapi profil' : 'Masuk / Daftar'}<ArrowRight size={17} /></button>
        {account.loading && <span role="status" className="auth-gate-status">Memeriksa sesi akun…</span>}
        {!isSupabaseConfigured && <p className="game-message">Layanan login belum tersambung. Hubungi pengelola untuk menyiapkan konfigurasi akun.</p>}
        {account.error && <p className="game-message" role="alert">{account.error}</p>}
      </section>
      <section className="ddd-memories" aria-label="Momen DDD"><HeroCarousel /><div className="memories-copy"><h2>DDD PIONIR Gadjah Mada 2027</h2></div></section>
    </main>
    <AccountModal />
  </div>;
}
