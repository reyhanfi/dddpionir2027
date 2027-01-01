import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { clearPrivatePhotoCache } from '../lib/privatePhotos';
import { Subdivision } from '../types';

export interface MemberProfile { id: string; name: string; subdivision: Subdivision; isOrganizer: boolean }
function useAccountState() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [error, setError] = useState('');
  const [showAccount, setShowAccount] = useState(false);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const profileRevision = useRef(0);
  const activeUserId = useRef<string | null>(null);
  const currentProfile = useRef<MemberProfile | null>(null);
  const loadProfile = useCallback(async (nextUser: User | null) => {
    const revision = ++profileRevision.current;
    const sameAccount = activeUserId.current === (nextUser?.id ?? null);
    activeUserId.current = nextUser?.id ?? null;
    setUser(nextUser); setError('');
    if (!sameAccount || !nextUser) { currentProfile.current = null; setProfile(null); }
    if (!nextUser || !supabase) { setLoading(false); return; }
    // Focus/token refresh for the same account must not flash the guest interface.
    setLoading(!currentProfile.current);
    try {
      const result = await supabase.from('member_profiles').select('id,name,subdivision,is_organizer').eq('id', nextUser.id).maybeSingle();
      if (revision !== profileRevision.current) return;
      if (result.error) { setError('Profil belum bisa dimuat. Coba lagi atau periksa setup akun.'); return; }
      const nextProfile: MemberProfile | null = result.data ? { id: result.data.id, name: result.data.name, subdivision: result.data.subdivision, isOrganizer: result.data.is_organizer === true } : null;
      currentProfile.current = nextProfile;
      setProfile(nextProfile);
    } catch {
      if (revision === profileRevision.current) setError('Koneksi terputus saat memperbarui profil. Coba lagi.');
    } finally {
      if (revision === profileRevision.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    clearPrivatePhotoCache();
  }, [user?.id]);
  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;
    let revision = 0;
    const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') { setPasswordRecovery(true); setShowAccount(true); }
      revision++;
      if (event === 'SIGNED_OUT') {
        profileRevision.current++;
        activeUserId.current = null;
        currentProfile.current = null;
        setUser(null); setProfile(null); setError(''); setLoading(false);
        setPasswordRecovery(false);
        return;
      }
      // Run profile queries outside Supabase's auth callback lock.
      window.setTimeout(() => { if (active) void loadProfile(session?.user ?? null); }, 0);
    });
    const syncAutoRefresh = () => {
      if (document.visibilityState === 'visible') client.auth.startAutoRefresh();
      else client.auth.stopAutoRefresh();
    };
    syncAutoRefresh();
    document.addEventListener('visibilitychange', syncAutoRefresh);
    const initialRevision = revision;
    void client.auth.getSession().then(({ data, error: authError }) => {
      if (!active || revision !== initialRevision) return;
      if (authError) { setError('Sesi belum dapat dimuat. Coba masuk lagi.'); setLoading(false); }
      else void loadProfile(data.session?.user ?? null);
    });
    return () => {
      active = false;
      profileRevision.current++;
      document.removeEventListener('visibilitychange', syncAutoRefresh);
      subscription.unsubscribe();
    };
  }, [loadProfile]);
  useEffect(() => {
    const client = supabase;
    if (!client || !user) return;
    let active = true;
    const reload = () => { if (active) void loadProfile(user); };
    const visible = () => { if (document.visibilityState === 'visible') reload(); };
    const channel = client.channel(`member-profile-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'member_profiles', filter: `id=eq.${user.id}` }, reload)
      .subscribe();
    document.addEventListener('visibilitychange', visible);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', visible);
      void client.removeChannel(channel);
    };
  }, [user, loadProfile]);
  async function saveProfile(name: string, subdivision: Subdivision) {
    if (!supabase || !user) throw new Error('Masuk terlebih dahulu.');
    if (!name.trim() || name.trim().length > 40 || !['DESIGN', 'DEKOR', 'EDITING', 'DOKUM', 'INTERNAL'].includes(subdivision)) throw new Error('Lengkapi nama dan subdivisi.');
    const next = { id: user.id, name: name.trim(), subdivision };
    const result = profile
      ? await supabase.from('member_profiles').update({ name: next.name }).eq('id', user.id).select('id,name,subdivision,is_organizer').single()
      : await supabase.from('member_profiles').insert(next).select('id,name,subdivision,is_organizer').single();
    if (result.error) throw new Error('Profil belum tersimpan. Periksa koneksi dan coba lagi.');
    currentProfile.current = { id: result.data.id, name: result.data.name, subdivision: result.data.subdivision, isOrganizer: result.data.is_organizer === true };
    setProfile(currentProfile.current); setError('');
  }
  return { user, profile, loading, error, showAccount, setShowAccount, saveProfile,
    passwordRecovery, finishPasswordRecovery: () => setPasswordRecovery(false),
    refresh: () => loadProfile(user),
    logout: async () => {
      if (!supabase) return;
      const { error: logoutError } = await supabase.auth.signOut();
      if (logoutError) throw new Error('Keluar gagal. Coba lagi.');
      profileRevision.current++;
      activeUserId.current = null; currentProfile.current = null;
      setUser(null); setProfile(null); setLoading(false); setShowAccount(false);
    },
  };
}
type Account = ReturnType<typeof useAccountState>;
const AccountContext = createContext<Account | null>(null);
export function AccountProvider({ children }: { children: ReactNode }) {
  const account = useAccountState();
  return <AccountContext.Provider value={account}>{children}</AccountContext.Provider>;
}
export function useAccount() {
  const value = useContext(AccountContext);
  if (!value) throw new Error('AccountProvider diperlukan.');
  return value;
}
