import { MobileNavigation } from './components/MobileNavigation';
import React, { useEffect, useLayoutEffect, useRef, useState, lazy, Suspense } from 'react';
import {
  Archive,
  CalendarRange,
  Camera,
  ChevronRight,
  FolderKanban,
  History,
  Home,
  Menu,
  Package,
  RefreshCw,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import { SubdivisionIcon } from './components/DomainIcons';
const dddLogo = '/media/ddd-logo.webp';
import { MyActivity } from './components/MyActivity';
import { CommunityDashboard } from './components/CommunityDashboard';
import { AccountModal } from './components/AccountModal';
import { StreakLeaderboardModal } from './components/StreakLeaderboardModal';
import { useAccount } from './store/AccountContext';
const EquipmentBookingPage = lazy(() => import('./components/EquipmentBookingPage').then(module => ({ default: module.EquipmentBookingPage })));
const EquipmentDetailPage = lazy(() => import('./components/EquipmentDetailPage').then(module => ({ default: module.EquipmentDetailPage })));
const EquipmentListPage = lazy(() => import('./components/EquipmentListPage').then(module => ({ default: module.EquipmentListPage })));
const LoanHistoryPage = lazy(() => import('./components/LoanHistoryPage').then(module => ({ default: module.LoanHistoryPage })));
const SubdivisionLinksPage = lazy(() => import('./components/SubdivisionLinksPage').then(module => ({ default: module.SubdivisionLinksPage })));
const FaceGalleryPage = lazy(() => import('./components/FaceGalleryPage').then(module => ({ default: module.FaceGalleryPage })));
import { useAppStore } from './store/useAppStore';
import { LinkSection, RouteView, Subdivision } from './types';
import { SUBDIVISIONS, SUBDIVISION_META } from './utils/labels';
import { canAccessLinkSection, hasSignedInProfile } from './utils/access';
import { AuthGate } from './components/AuthGate';
import { PwaControls } from './components/PwaControls';
import { PageSkeleton } from './components/Skeleton';

function getGreeting(date: Date): string {
  const h = date.getHours();
  return `Selamat ${h < 4 || h >= 18 ? 'malam' : h < 11 ? 'pagi' : h < 15 ? 'siang' : 'sore'}`;
}

export function App() {
  const account = useAccount();
  const accountPending = account.loading && !account.profile;
  const authorized = hasSignedInProfile(account.user, account.profile);
  const store = useAppStore();
  const [routeStack, setRouteStack] = useState<RouteView[]>([{ page: 'HOME' }]);
  const [navDir, setNavDir] = useState<'forward' | 'back'>('forward');
  const hasNavigated = useRef(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [cameraRequest, setCameraRequest] = useState(0);
  const [mobileLayout, setMobileLayout] = useState(() => window.matchMedia('(max-width: 1023px)').matches);
  const mobileNavTrigger = useRef<HTMLButtonElement>(null);
  const navigation = useRef<HTMLElement>(null);
  const sideNav = useRef<HTMLElement>(null);
  const activeBlob = useRef<HTMLSpanElement>(null);
  const [activeMarker, setActiveMarker] = useState<{ top: number; height: number; width: number } | null>(null);
  const currentRoute = routeStack[routeStack.length - 1];

  const routeStackRef = useRef(routeStack);
  routeStackRef.current = routeStack;

  const commitStack = (nextStack: RouteView[], direction: 'forward' | 'back', historyMode: 'push' | 'replace' = 'push') => {
    hasNavigated.current = true;
    setMobileNavOpen(false);
    setNavDir(direction);
    setRouteStack(nextStack);
    routeStackRef.current = nextStack;
    if (historyMode === 'push') {
      window.history.pushState({ dddRoute: true, stack: nextStack }, '');
    } else {
      window.history.replaceState({ dddRoute: true, stack: nextStack }, '');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const pushRoute = (next: RouteView) => {
    const current = routeStackRef.current;
    const last = current[current.length - 1];
    if (JSON.stringify(last) === JSON.stringify(next)) {
      setMobileNavOpen(false);
      return;
    }
    commitStack([...current, next], 'forward', 'push');
  };

  const navigate = (next: RouteView) => {
    const nextStack: RouteView[] = next.page === 'HOME' ? [{ page: 'HOME' }] : [{ page: 'HOME' }, next];
    const current = routeStackRef.current;
    const last = current[current.length - 1];
    if (JSON.stringify(last) === JSON.stringify(next)) {
      setMobileNavOpen(false);
      return;
    }
    commitStack(nextStack, next.page === 'HOME' ? 'back' : 'forward', next.page === 'HOME' ? 'replace' : 'push');
  };

  const goHome = () => {
    const current = routeStackRef.current;
    if (current.length === 1 && current[0].page === 'HOME') {
      setMobileNavOpen(false);
      return;
    }
    commitStack([{ page: 'HOME' }], 'back', 'replace');
  };

  useEffect(() => {
    if (!window.history.state?.dddRoute) {
      window.history.replaceState({ dddRoute: true, stack: [{ page: 'HOME' }] }, '');
    }
    const handlePopState = (event: PopStateEvent) => {
      setMobileNavOpen(false);
      const stateStack = event.state?.dddRoute && Array.isArray(event.state.stack) && event.state.stack.length > 0
        ? (event.state.stack as RouteView[])
        : [{ page: 'HOME' } as RouteView];
      hasNavigated.current = true;
      setNavDir('back');
      setRouteStack(stateStack);
      routeStackRef.current = stateStack;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const visibleSubdivisions = account.profile?.isOrganizer ? SUBDIVISIONS : account.profile ? [account.profile.subdivision] : [];
  const openAccount = () => { setMobileNavOpen(false); account.setShowAccount(true); };
  const canAccessSection = (section: LinkSection) => canAccessLinkSection(account.profile, section);
  const handleOpenSubdivision = (sub: Subdivision) => {
    if (!account.profile) { openAccount(); return; }
    if (canAccessSection(sub)) pushRoute({ page: 'LINKS', section: sub });
  };
  const handleOpenSection = (section: LinkSection) => {
    if (!authorized) { openAccount(); return; }
    if (section === 'UMUM' || section === 'ALL_DDD') { pushRoute({ page: 'LINKS', section: 'UMUM' }); return; }
    if (!account.profile) { openAccount(); return; }
    if (canAccessSection(section)) pushRoute({ page: 'LINKS', section });
  };
  useEffect(() => {
    if (currentRoute.page === 'LINKS' && !canAccessSection(currentRoute.section)) setRouteStack([{ page: 'HOME' }]);
  }, [account.user?.id, account.profile?.subdivision, account.profile?.isOrganizer]);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 1023px)');
    const resize = () => {
      setMobileLayout(media.matches);
      if (!media.matches) setMobileNavOpen(false);
    };
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, []);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const drawer = navigation.current;
    drawer?.querySelector<HTMLButtonElement>('button')?.focus();
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setMobileNavOpen(false); }
      if (event.key !== 'Tab' || !drawer) return;
      const controls = drawer.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]');
      const first = controls[0]; const last = controls[controls.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', keyboard);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', keyboard);
      mobileNavTrigger.current?.focus();
    };
  }, [mobileNavOpen]);

  const routeKey =
    currentRoute.page === 'LINKS'
      ? `LINKS-${currentRoute.section}`
      : currentRoute.page === 'EQUIPMENT_DETAIL'
        ? `EQUIPMENT_DETAIL-${currentRoute.equipmentId}`
        : currentRoute.page === 'LOAN_HISTORY'
          ? `LOAN_HISTORY-${currentRoute.filterEquipmentId ?? 'ALL'}`
          : currentRoute.page;

  const activeKey =
    currentRoute.page === 'HOME'
      ? 'HOME'
      : currentRoute.page === 'LINKS'
        ? currentRoute.section
        : currentRoute.page === 'EQUIPMENT_DETAIL'
          ? 'EQUIPMENT_LIST'
          : currentRoute.page;

  const pageTitle =
    currentRoute.page === 'HOME'
      ? 'Dashboard'
      : currentRoute.page === 'LINKS'
        ? currentRoute.section === 'JUNDAN'
          ? 'Arsip Organizer'
          : currentRoute.section === 'UMUM'
            ? 'Info & Agenda Umum'
            : currentRoute.section === 'ALL_DDD' ? 'Info & Agenda Umum'
            : SUBDIVISION_META[currentRoute.section].label
        : currentRoute.page === 'EQUIPMENT_LIST'
          ? 'List Alat'
          : currentRoute.page === 'EQUIPMENT_DETAIL'
            ? 'Detail Alat'
            : currentRoute.page === 'EQUIPMENT_BOOKING'
              ? 'Booking Alat'
              : currentRoute.page === 'MY_ACTIVITY' ? 'Aktivitas saya'
              : currentRoute.page === 'FACE_GALLERY'
                ? 'Face of DDD'
                : 'Riwayat Peminjaman';

  const pageSub = account.profile
    ? (account.profile.isOrganizer ? 'Admin' : SUBDIVISION_META[account.profile.subdivision].label)
    : accountPending ? 'Memuat akun…' : 'Pengunjung';

  useLayoutEffect(() => {
    const nav = sideNav.current;
    if (!nav) return;
    const measure = () => {
      const active = nav.querySelector<HTMLElement>('.side-a[data-active="true"]');
      if (!active) { setActiveMarker(null); return; }
      setActiveMarker({ top: active.offsetTop, height: active.offsetHeight, width: active.offsetWidth });
    };
    measure();
    const blob = activeBlob.current;
    if (blob && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const current = getComputedStyle(blob).transform;
      blob.getAnimations().forEach(animation => animation.cancel());
      blob.animate([
        { transform: current === 'none' ? 'scale(1)' : current },
        { transform: 'scale(1.025, .84)', offset: .3 },
        { transform: 'scale(.985, 1.07)', offset: .65 },
        { transform: 'scale(1)' },
      ], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [activeKey, account.loading, account.profile?.subdivision, account.profile?.isOrganizer]);

  if (!authorized && accountPending) {
    return (
      <div className="account-loading-screen" role="status" aria-live="polite">
        <img src={dddLogo} alt="Logo DDD" width={64} height={64} />
        <span>Memuat sesi akun…</span>
      </div>
    );
  }

  if (!authorized) return <AuthGate />;

  return (
    <div className="app-frame">
      <div className="app-layout">
        {/* Sidebar desktop */}
        <button className={`mobile-nav-backdrop${mobileNavOpen ? ' mobile-nav-backdrop-open' : ''}`} type="button" aria-label="Tutup menu navigasi" aria-hidden={!mobileNavOpen} tabIndex={-1} onClick={() => setMobileNavOpen(false)} />
        <aside id="main-navigation" ref={navigation} className={`app-side${mobileNavOpen ? ' mobile-nav-open' : ''}`} inert={(mobileLayout && !mobileNavOpen) || undefined} role={mobileNavOpen ? 'dialog' : undefined} aria-modal={mobileNavOpen || undefined} aria-label="Navigasi utama">
          <div className="sidebar-brand-row">
          <button type="button" onClick={() => navigate({ page: 'HOME' })} className="side-brand">
            <span className="side-logo">
              <img src={dddLogo} alt="Logo DDD" className="brand-image" width={45} height={45} />
            </span>
            <span>
              <span className="side-name">
                DDD <b>Hub</b>
              </span>
              <span className="side-sub">PIONIR 2027</span>
            </span>
          </button>
          <button type="button" className="mobile-nav-close icon-btn" aria-label="Tutup sidebar" onClick={() => setMobileNavOpen(false)}><X size={20} /></button>
          </div>

          <nav ref={sideNav} className="side-nav" aria-label="Menu">
            <span className="side-active-indicator" aria-hidden="true" style={{ opacity: activeMarker ? 1 : 0, transform: `translateY(${activeMarker?.top ?? 0}px)`, height: activeMarker?.height ?? 40, width: activeMarker?.width ?? '100%' }}><span ref={activeBlob} className="side-active-blob" /></span>
            <span className="side-sec">Pantau</span>
            <button
              type="button"
              onClick={() => navigate({ page: 'HOME' })}
              className="side-a"
              data-active={activeKey === 'HOME' || undefined}
            >
              <Home className="w-4 h-4" />
              Beranda
            </button>
            <button
              type="button"
              onClick={() => handleOpenSection('UMUM')}
              className="side-a"
              data-active={activeKey === 'UMUM' || undefined}
            >
              <FolderKanban className="w-4 h-4" />
              Info &amp; Agenda Umum
            </button>
            {store.isOrganizer && (
              <button
                type="button"
                onClick={() => handleOpenSection('JUNDAN')}
                className="side-a"
                data-active={activeKey === 'JUNDAN' || undefined}
              >
                <Archive className="w-4 h-4" />
                Arsip Organizer
              </button>
            )}

            <span className="side-sec">Subdivisi kamu</span>{!account.profile && !accountPending && <button className="side-a" onClick={openAccount}>Masuk untuk akses subdivisi</button>}
            {visibleSubdivisions.map((sub) => {
              const meta = SUBDIVISION_META[sub];
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => handleOpenSubdivision(sub)}
                  className="side-a"
                  data-active={activeKey === sub || undefined}
                >
                  <SubdivisionIcon sub={sub} className="w-4 h-4" />
                  {meta.label}
                </button>
              );
            })}

            <span className="side-sec">Peralatan</span>
            <button type="button" className="side-a" data-active={activeKey === 'MY_ACTIVITY' || undefined} onClick={() => pushRoute({ page: 'MY_ACTIVITY' })}><Package className="w-4 h-4" />Aktivitas saya</button>
            <button
              type="button"
              onClick={() => pushRoute({ page: 'EQUIPMENT_LIST' })}
              className="side-a"
              data-active={activeKey === 'EQUIPMENT_LIST' || undefined}
            >
              <Camera className="w-4 h-4" />
              List Alat
            </button>
            <button
              type="button"
              onClick={() => pushRoute({ page: 'EQUIPMENT_BOOKING' })}
              className="side-a"
              data-active={activeKey === 'EQUIPMENT_BOOKING' || undefined}
            >
              <CalendarRange className="w-4 h-4" />
              Booking Alat
            </button>
            <button
              type="button"
              onClick={() => pushRoute({ page: 'LOAN_HISTORY' })}
              className="side-a"
              data-active={activeKey === 'LOAN_HISTORY' || undefined}
            >
              <History className="w-4 h-4" />
              Riwayat Peminjaman
            </button>
          </nav>

          <div className="side-foot">
            <button type="button" disabled={accountPending} className="side-user-card" onClick={openAccount} aria-label={account.profile ? 'Buka profil akun' : 'Masuk atau daftar'}>
              <span className="side-avatar">
                {store.isOrganizer ? <ShieldCheck className="w-4 h-4" /> : 'DD'}
              </span>
              <span className="side-user-txt">
                <strong>{accountPending ? 'Memuat akun…' : account.profile?.name || 'Masuk / Daftar'}</strong>
                <span>{account.profile ? (account.profile.isOrganizer ? 'Admin' : SUBDIVISION_META[account.profile.subdivision].label) : accountPending ? 'Menyiapkan profil' : 'Masuk untuk akses akun'}</span>
              </span>
            </button>
          </div>
        </aside>

        {/* Lembar isi */}
        <main className="sheet" inert={mobileNavOpen || undefined}>
          {/* Topbar desktop */}
          <header className="topbar">
            <div className="topbar-heading">
              <div className="min-w-0">
              <h1 className="topbar-title">{pageTitle}</h1>
              <p className="topbar-sub">{pageSub}</p>
              </div>
            </div>
            <div className="topbar-right">
              {!account.profile && !accountPending && <button className="account-button" onClick={openAccount}>{account.user ? 'Lengkapi profil' : 'Masuk / Daftar'}</button>}
              <PwaControls />

              <button
                type="button"
                onClick={() => setLeaderboardOpen(true)}
                title="Leaderboard streak"
                aria-label="Leaderboard streak"
                className="icon-btn"
              >
                <Trophy className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => store.refreshData()}
                disabled={store.loading || !store.isCloudConnected}
                title="Sinkronkan data"
                aria-label="Sinkronkan data"
                className="icon-btn"
              >
                <RefreshCw className={`w-4 h-4 ${store.loading ? 'animate-spin' : ''}`} />
              </button>
              <button ref={mobileNavTrigger} type="button" className="mobile-menu-button" aria-label="Buka menu navigasi" aria-expanded={mobileNavOpen} aria-controls="main-navigation" onClick={() => setMobileNavOpen(true)}><Menu size={20} /></button>
            </div>
          </header>

          <div
            key={routeKey}
            className={`sheet-body ${hasNavigated.current ? 'page-enter' : ''} ${currentRoute.page !== 'HOME' ? 'sheet-body-inner' : ''} ${navDir === 'back' ? 'page-enter-back' : ''}`}
          >
            {store.syncError && <div className="alert-banner app-sync-error" data-tone="crit" role="alert"><span>{store.syncError}</span><button type="button" className="btn btn-secondary" disabled={store.loading} onClick={() => void store.refreshData()}>Coba lagi</button></div>}
            <Suspense fallback={<PageSkeleton />}>
            {currentRoute.page === 'MY_ACTIVITY' && <><button className="btn btn-secondary" onClick={goHome}><ChevronRight className="rotate-180" size={16} />Beranda</button><MyActivity store={store} onNavigate={pushRoute} /></>}
            {currentRoute.page === 'HOME' && (
              <div className="home-dashboard">
                <div className="dashboard-intro">
                  <div><h1>{accountPending ? <span className="skeleton greeting-skeleton" aria-label="Memuat nama akun" /> : <>{getGreeting(new Date())}, {account.profile?.name || 'Nama Kamu'}.</>}</h1></div>

                </div>

                <CommunityDashboard
                  afterHero={<MyActivity store={store} compact onNavigate={pushRoute} />}
                  onSeeAllPhotos={() => pushRoute({ page: 'FACE_GALLERY' })}
                  cameraRequest={cameraRequest}
                  onCameraHandled={() => setCameraRequest(0)}
                />
                <section className="hub-shortcuts" aria-labelledby="shortcut-title">
                  <div className="shortcut-heading"><h2 id="shortcut-title">Keperluan DDD</h2></div>
                  <div className="shortcut-grid">
                    <button onClick={() => navigate({ page: 'EQUIPMENT_LIST' })}><Camera size={19} /><span><strong>Daftar alat</strong></span><ChevronRight size={16} /></button>
                    <button onClick={() => navigate({ page: 'EQUIPMENT_BOOKING' })}><CalendarRange size={19} /><span><strong>Booking alat</strong></span><ChevronRight size={16} /></button>
                    <button onClick={() => navigate({ page: 'LOAN_HISTORY' })}><History size={19} /><span><strong>Riwayat</strong></span><ChevronRight size={16} /></button>
                    <button onClick={() => handleOpenSection('UMUM')}><FolderKanban size={19} /><span><strong>Info & agenda umum</strong></span><ChevronRight size={16} /></button>
                  </div>
                  <div className="subdivision-shortcuts" role="group" aria-labelledby="subdivision-shortcuts-title">
                    <span id="subdivision-shortcuts-title" className="subdivision-shortcuts-label">Subdivisi</span>
                    {visibleSubdivisions.map(sub => <button type="button" key={sub} onClick={() => handleOpenSubdivision(sub)}><SubdivisionIcon sub={sub} className="w-4 h-4" />{SUBDIVISION_META[sub].label}</button>)}
                    {!account.profile && !accountPending && <button onClick={openAccount}>Masuk untuk membuka subdivisi kamu</button>}
                  </div>
                </section>
              </div>
            )}

            {/* SUBDIVISION / UMUM / JUNDAN LINKS */}
            {currentRoute.page === 'LINKS' &&
              canAccessSection(currentRoute.section) && (
                <SubdivisionLinksPage
                  store={store}
                  section={currentRoute.section === 'ALL_DDD' ? 'UMUM' : currentRoute.section}
                  onBack={goHome}
                />
              )}

            {/* FACE OF DDD GALLERY */}
            {currentRoute.page === 'FACE_GALLERY' && <FaceGalleryPage onBack={goHome} />}

            {/* EQUIPMENT LIST */}
            {currentRoute.page === 'EQUIPMENT_LIST' && (
              <EquipmentListPage
                store={store}
                onBack={goHome}
                onSelectEquipment={(equipmentId) =>
                  pushRoute({ page: 'EQUIPMENT_DETAIL', equipmentId })
                }
                onOpenBooking={() => pushRoute({ page: 'EQUIPMENT_BOOKING' })}
                onOpenHistory={() => pushRoute({ page: 'LOAN_HISTORY' })}
              />
            )}

            {/* EQUIPMENT DETAIL */}
            {currentRoute.page === 'EQUIPMENT_DETAIL' && (
              <EquipmentDetailPage
                store={store}
                equipmentId={currentRoute.equipmentId}
                pickupBookingId={currentRoute.pickupBookingId}
                returnLoanId={currentRoute.returnLoanId}
                onBack={() => navigate({ page: 'EQUIPMENT_LIST' })}
                onOpenBooking={(preselectEquipmentId) =>
                  pushRoute({ page: 'EQUIPMENT_BOOKING', preselectEquipmentId })
                }
                onOpenEquipmentHistory={(filterEquipmentId) =>
                  pushRoute({ page: 'LOAN_HISTORY', filterEquipmentId })
                }
              />
            )}

            {/* EQUIPMENT BOOKING TIMELINE */}
            {currentRoute.page === 'EQUIPMENT_BOOKING' && (
              <EquipmentBookingPage
                store={store}
                preselectEquipmentId={currentRoute.preselectEquipmentId}
                onBack={() => navigate({ page: 'EQUIPMENT_LIST' })}
              />
            )}

            {/* LOAN HISTORY */}
            {currentRoute.page === 'LOAN_HISTORY' && (
              <LoanHistoryPage
                store={store}
                filterEquipmentId={currentRoute.filterEquipmentId}
                onBack={() => navigate({ page: 'EQUIPMENT_LIST' })}
              />
            )}
            </Suspense>
          </div>
        </main>
      </div>

      {!mobileNavOpen && (
        <MobileNavigation activeKey={activeKey} onHome={goHome}
          onEquipment={() => navigate({ page: 'EQUIPMENT_LIST' })}
          onAttendance={() => { if (currentRoute.page !== 'HOME') navigate({ page: 'HOME' }); setCameraRequest(n => n + 1); }}
          onActivity={() => navigate({ page: 'MY_ACTIVITY' })} onMenu={() => setMobileNavOpen(true)} />
      )}

      {store.notice && <div className="app-toast" role="status"><span>{store.notice}</span><button type="button" aria-label="Tutup pemberitahuan" onClick={store.dismissNotice}><X size={18} /></button></div>}
      <AccountModal />
      <StreakLeaderboardModal open={leaderboardOpen} onClose={() => setLeaderboardOpen(false)} />

    </div>
  );
}

export default App;
