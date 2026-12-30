import React, { useState } from 'react';
import {
  Archive,
  CalendarRange,
  Camera,
  ChevronRight,
  Cloud,
  CloudOff,
  FolderKanban,
  History,
  Home,
  Lock,
  LockOpen,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { SubdivisionIcon } from './components/DomainIcons';
import { HeroScene } from './components/HeroScene';
import { EquipmentBookingPage } from './components/EquipmentBookingPage';
import { EquipmentDetailPage } from './components/EquipmentDetailPage';
import { EquipmentListPage } from './components/EquipmentListPage';
import { LoanHistoryPage } from './components/LoanHistoryPage';
import { OrganizerLockModal } from './components/OrganizerLockModal';
import { SubdivisionLinksPage } from './components/SubdivisionLinksPage';
import { SubdivisionLockModal } from './components/SubdivisionLockModal';
import { useAppStore } from './store/useAppStore';
import { LinkSection, RouteView, Subdivision } from './types';
import { SUBDIVISIONS, SUBDIVISION_META } from './utils/labels';

function formatLongDate(date: Date): string {
  return date.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function getGreeting(date: Date): string {
  const h = date.getHours();
  return `Selamat ${h < 4 || h >= 18 ? 'malam' : h < 11 ? 'pagi' : h < 15 ? 'siang' : 'sore'}`;
}

export function App() {
  const store = useAppStore();
  const [routeStack, setRouteStack] = useState<RouteView[]>([{ page: 'HOME' }]);
  const [navDir, setNavDir] = useState<'forward' | 'back'>('forward');
  const [pendingUnlockSub, setPendingUnlockSub] = useState<Subdivision | null>(null);
  const [showOrganizerModal, setShowOrganizerModal] = useState(false);

  const currentRoute = routeStack[routeStack.length - 1];

  const pushRoute = (next: RouteView) => {
    setNavDir('forward');
    setRouteStack((prev) => [...prev, next]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigate = (next: RouteView) => {
    setNavDir('forward');
    setRouteStack(next.page === 'HOME' ? [{ page: 'HOME' }] : [{ page: 'HOME' }, next]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = () => {
    setNavDir('back');
    setRouteStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : [{ page: 'HOME' }]));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSubdivision = (sub: Subdivision) => {
    if (store.isOrganizer || store.isSubdivisionUnlocked(sub)) {
      navigate({ page: 'LINKS', section: sub });
    } else {
      setPendingUnlockSub(sub);
    }
  };

  const handleOpenSection = (section: LinkSection) => {
    if (section === 'JUNDAN') {
      if (store.isOrganizer) navigate({ page: 'LINKS', section });
      return;
    }
    if (section === 'UMUM') {
      navigate({ page: 'LINKS', section });
      return;
    }
    handleOpenSubdivision(section);
  };

  const diSekreCount = store.equipment.filter(
    (eq) => store.getEquipmentStatus(eq.id) === 'DI_SEKRE'
  ).length;
  const dipinjamCount = store.equipment.length - diSekreCount;
  const totalBookings = store.bookings.length;
  const totalLinks = store.links.length;
  const umumLinkCount = store.links.filter((l) => l.section === 'UMUM').length;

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
      ? `${getGreeting(new Date())}, Senandung Pitung`
      : currentRoute.page === 'LINKS'
        ? currentRoute.section === 'JUNDAN'
          ? 'jundan'
          : currentRoute.section === 'UMUM'
            ? 'Info & Agenda Umum'
            : SUBDIVISION_META[currentRoute.section].label
        : currentRoute.page === 'EQUIPMENT_LIST'
          ? 'List Alat'
          : currentRoute.page === 'EQUIPMENT_DETAIL'
            ? 'Detail Alat'
            : currentRoute.page === 'EQUIPMENT_BOOKING'
              ? 'Booking Alat'
              : 'Riwayat Peminjaman';

  const pageSub = `${formatLongDate(new Date())} · ${
    store.isOrganizer ? 'Mode Organizer' : 'Mode Tamu'
  }`;

  return (
    <div className="app-frame">
      <div className="app-layout">
        {/* Sidebar desktop */}
        <aside className="app-side" aria-label="Navigasi utama">
          <button type="button" onClick={() => navigate({ page: 'HOME' })} className="side-brand">
            <span className="side-logo">
              <Sparkles className="w-5 h-5" />
            </span>
            <span>
              <span className="side-name">
                DDD <b>Hub</b>
              </span>
              <span className="side-sub">PIONIR 2027</span>
            </span>
          </button>

          <div className="side-box">
            <span>Divisi aktif</span>
            <strong>Divisi DDD</strong>
          </div>

          <nav className="side-nav" aria-label="Menu">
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
                jundan
              </button>
            )}

            <span className="side-sec">Subdivisi</span>
            {SUBDIVISIONS.map((sub) => {
              const meta = SUBDIVISION_META[sub];
              const unlocked = store.isOrganizer || store.isSubdivisionUnlocked(sub);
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
                  {unlocked ? (
                    <LockOpen className="side-lock" />
                  ) : (
                    <Lock className="side-lock" />
                  )}
                </button>
              );
            })}

            <span className="side-sec">Peralatan</span>
            <button
              type="button"
              onClick={() => navigate({ page: 'EQUIPMENT_LIST' })}
              className="side-a"
              data-active={activeKey === 'EQUIPMENT_LIST' || undefined}
            >
              <Camera className="w-4 h-4" />
              List Alat
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'EQUIPMENT_BOOKING' })}
              className="side-a"
              data-active={activeKey === 'EQUIPMENT_BOOKING' || undefined}
            >
              <CalendarRange className="w-4 h-4" />
              Booking Alat
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'LOAN_HISTORY' })}
              className="side-a"
              data-active={activeKey === 'LOAN_HISTORY' || undefined}
            >
              <History className="w-4 h-4" />
              Riwayat Peminjaman
            </button>
          </nav>

          <div className="side-foot">
            <div className="side-user-card">
              <span className="side-avatar">
                {store.isOrganizer ? <ShieldCheck className="w-4 h-4" /> : 'DD'}
              </span>
              <span className="side-user-txt">
                <strong>{store.isOrganizer ? 'Mode Organizer' : 'Mode Tamu'}</strong>
                <span>{store.isOrganizer ? 'Akses penuh aktif' : 'Butuh password organizer'}</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowOrganizerModal(true)}
              className="btn btn-secondary btn-sm btn-block"
            >
              {store.isOrganizer ? 'Kelola Organizer' : 'Masuk Organizer'}
            </button>
          </div>
        </aside>

        {/* Lembar isi */}
        <div className="sheet">
          {/* Topbar desktop */}
          <header className="topbar">
            <div className="min-w-0">
              <h1 className="topbar-title">{pageTitle}</h1>
              <p className="topbar-sub">{pageSub}</p>
            </div>
            <div className="topbar-right">
              {store.isCloudConnected ? (
                <span className="status-pill" data-tone="good">
                  <i />
                  Tersinkron realtime
                </span>
              ) : (
                <span className="status-pill">
                  <i />
                  Data lokal
                </span>
              )}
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
              <button
                type="button"
                onClick={() => setShowOrganizerModal(true)}
                title={store.isOrganizer ? 'Mode Organizer' : 'Akses Organizer'}
                aria-label="Akses Organizer"
                className="icon-btn"
              >
                <ShieldCheck className="w-4 h-4" />
              </button>
            </div>
          </header>

          <div
            key={routeKey}
            className={`sheet-body page-enter ${navDir === 'back' ? 'page-enter-back' : ''}`}
          >
            {currentRoute.page === 'HOME' && (
              <div className="space-y-5 lg:space-y-6">
                {/* Baris atas: kartu pembuka hijau + akses cepat */}
                <div className="grid gap-4 lg:grid-cols-12 lg:items-stretch">
                  <div className="hero-mesh rounded-[22px] overflow-hidden lg:col-span-8 flex flex-col">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setShowOrganizerModal(true)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setShowOrganizerModal(true);
                        }
                      }}
                      className="relative flex-1 p-5 lg:p-8 flex items-start justify-between gap-3 cursor-pointer select-none overflow-hidden"
                    >
                      <div className="relative z-10 min-w-0 max-w-full lg:max-w-[56%] home-anim home-anim-1">
                        <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[var(--hero-ink-2)]">
                          PIONIR 2027 · Divisi DDD
                        </span>

                        <h1 className="mt-3 text-[28px] sm:text-[32px] lg:text-[40px] font-semibold leading-[1.08] tracking-[-0.035em] text-[var(--hero-ink)]">
                          Warung
                          <br />
                          DDD PIONIR 2027
                          <br />
                          <em className="not-italic text-[var(--hero-sun)]">JOSJIS</em>
                        </h1>

                        <p className="mt-3 text-[13px] lg:text-[15px] leading-relaxed text-[var(--hero-ink-2)] max-w-[28rem]">
                          Link subdivisi, info agenda, dan pencatatan peminjaman alat.
                        </p>

                        <div className="mt-5 flex items-center gap-2 flex-wrap">
                          <span className="hero-cta inline-flex items-center gap-1.5 h-10 px-4 rounded-full text-[13px] font-semibold">
                            <Sparkles className="w-4 h-4 text-[var(--hero-sun)]" />
                            {store.isOrganizer ? 'Mode Organizer aktif' : 'Ketuk untuk organizer'}
                          </span>
                          {store.isOrganizer && (
                            <span className="hero-glass inline-flex items-center gap-1 h-10 px-3.5 rounded-full text-[12px] font-semibold text-[var(--hero-ink)]">
                              <ShieldCheck className="w-3.5 h-3.5 text-[var(--hero-sun)]" />
                              Organizer
                            </span>
                          )}
                        </div>
                      </div>

                      <HeroScene />
                    </div>

                    <div className="hero-bar home-anim home-anim-2">
                      <div className="hero-progress">
                        <span
                          className="hero-progress-fill"
                          style={{
                            width: `${
                              store.equipment.length
                                ? Math.round((diSekreCount / store.equipment.length) * 100)
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <span className="inline-flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-[var(--good)]" />
                          {diSekreCount} di sekre
                          <span className="text-[var(--hero-ink-2)] font-medium">
                            {store.equipment.length
                              ? `${Math.round((diSekreCount / store.equipment.length) * 100)}%`
                              : '0%'}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-[var(--warn)]" />
                          {dipinjamCount} dipinjam
                          <span className="text-[var(--hero-ink-2)] font-medium">
                            {store.equipment.length
                              ? `${Math.round((dipinjamCount / store.equipment.length) * 100)}%`
                              : '0%'}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-2">
                          <span className="w-2 h-2 rounded-sm bg-[oklch(80%_0.1_250)]" />
                          {totalLinks} link
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Akses cepat — hanya desktop */}
                  <div className="hidden lg:flex lg:col-span-4 card-flat p-4 flex-col gap-1">
                    <div className="flex items-center justify-between gap-2 px-1 pb-1">
                      <h2 className="text-[15px] font-semibold text-[var(--ink)]">Akses Cepat</h2>
                      <span className="meta-text">DDD Hub</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate({ page: 'EQUIPMENT_BOOKING' })}
                      className="flex items-center gap-3 p-2.5 rounded-[14px] text-left transition-colors hover:bg-[var(--surface-2)] group tone-green"
                    >
                      <span className="tile tile-sm">
                        <CalendarRange className="w-4 h-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-semibold text-[var(--ink)]">
                          Booking Alat
                        </span>
                        <span className="block text-[12px] text-[var(--ink-3)]">
                          {totalBookings} jadwal tercatat
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[var(--ink-3)] transition-transform group-hover:translate-x-0.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate({ page: 'LOAN_HISTORY' })}
                      className="flex items-center gap-3 p-2.5 rounded-[14px] text-left transition-colors hover:bg-[var(--surface-2)] group tone-blue"
                    >
                      <span className="tile tile-sm">
                        <History className="w-4 h-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-semibold text-[var(--ink)]">
                          Riwayat Peminjaman
                        </span>
                        <span className="block text-[12px] text-[var(--ink-3)]">
                          {store.loans.length} catatan
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[var(--ink-3)] transition-transform group-hover:translate-x-0.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate({ page: 'EQUIPMENT_LIST' })}
                      className="flex items-center gap-3 p-2.5 rounded-[14px] text-left transition-colors hover:bg-[var(--surface-2)] group tone-amber"
                    >
                      <span className="tile tile-sm">
                        <Camera className="w-4 h-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-semibold text-[var(--ink)]">
                          List Alat
                        </span>
                        <span className="block text-[12px] text-[var(--ink-3)]">
                          {store.equipment.length} alat terdaftar
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[var(--ink-3)] transition-transform group-hover:translate-x-0.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenSection('UMUM')}
                      className="flex items-center gap-3 p-2.5 rounded-[14px] text-left transition-colors hover:bg-[var(--surface-2)] group tone-green"
                    >
                      <span className="tile tile-sm">
                        <FolderKanban className="w-4 h-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-semibold text-[var(--ink)]">
                          Info &amp; Agenda Umum
                        </span>
                        <span className="block text-[12px] text-[var(--ink-3)]">
                          {umumLinkCount} link tersimpan
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-[var(--ink-3)] transition-transform group-hover:translate-x-0.5" />
                    </button>

                    <div className="mt-auto flex items-center gap-2 px-2 pt-2 border-t border-[var(--line)] text-[12px] text-[var(--ink-2)]">
                      {store.isCloudConnected ? (
                        <>
                          <Cloud className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                          Tersinkron ke cloud · realtime
                        </>
                      ) : (
                        <>
                          <CloudOff className="w-3.5 h-3.5 text-[var(--ink-3)] shrink-0" />
                          Tersimpan di perangkat ini
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {store.syncError && (
                  <div className="alert-banner" data-tone="crit">
                    {store.syncError}
                  </div>
                )}

                {/* Strip KPI — hanya desktop */}
                <div className="kpis home-anim home-anim-3">
                  <button type="button" onClick={() => handleOpenSection('UMUM')} className="kpi">
                    <span className="kpi-label">Link tersimpan</span>
                    <span className="kpi-value">
                      {totalLinks}
                      <span className="kpi-unit">link</span>
                    </span>
                    <span className="kpi-foot">Info, subdivisi, jundan</span>
                  </button>
                  <button type="button" onClick={() => navigate({ page: 'EQUIPMENT_LIST' })} className="kpi">
                    <span className="kpi-label">Total alat</span>
                    <span className="kpi-value">
                      {store.equipment.length}
                      <span className="kpi-unit">unit</span>
                    </span>
                    <span className="kpi-foot">Terdaftar di sekre</span>
                  </button>
                  <button type="button" onClick={() => navigate({ page: 'EQUIPMENT_LIST' })} className="kpi">
                    <span className="kpi-label">Di sekre</span>
                    <span className="kpi-value">{diSekreCount}</span>
                    <span className="kpi-foot">Siap dipinjam</span>
                  </button>
                  <button type="button" onClick={() => navigate({ page: 'EQUIPMENT_LIST' })} className="kpi">
                    <span className="kpi-label">Sedang dipinjam</span>
                    <span className="kpi-value">{dipinjamCount}</span>
                    <span className="kpi-foot">Dari total alat</span>
                  </button>
                </div>

                {/* Menu utama */}
                <section className="space-y-2.5">
                  <h2 className="section-label px-1">Menu</h2>

                  <div
                    className={`grid gap-2.5 sm:grid-cols-2 ${
                      store.isOrganizer ? 'lg:grid-cols-3' : ''
                    } stagger`}
                  >
                    {store.isOrganizer && (
                      <button
                        onClick={() => handleOpenSection('JUNDAN')}
                        className="card-modern w-full p-4 flex items-center justify-between gap-3 text-left group active:scale-[0.99] tone-amber"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="tile tone-amber">
                            <Archive className="w-4 h-4" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-[14px] font-semibold text-[var(--ink)]">
                              jundan
                            </span>
                            <span className="block text-[12px] text-[var(--ink-3)] truncate">
                              Arsip &amp; berkas internal
                            </span>
                          </span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[var(--ink-3)] shrink-0 transition-transform group-hover:translate-x-0.5" />
                      </button>
                    )}

                    <button
                      onClick={() => handleOpenSection('UMUM')}
                      className="card-modern w-full p-4 flex items-center justify-between gap-3 text-left group active:scale-[0.99] tone-green"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="tile tone-green">
                          <FolderKanban className="w-4 h-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[14px] font-semibold text-[var(--ink)]">
                            Info &amp; Agenda Umum
                          </span>
                          <span className="block text-[12px] text-[var(--ink-3)] truncate">
                            Pengumuman dan tautan bersama
                          </span>
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--ink-3)] shrink-0 transition-transform group-hover:translate-x-0.5" />
                    </button>

                    <button
                      onClick={() => navigate({ page: 'EQUIPMENT_LIST' })}
                      className="card-modern w-full p-4 flex items-center justify-between gap-3 text-left group active:scale-[0.99] tone-green"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="tile tile-lg tone-green">
                          <Camera className="w-5 h-5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[15px] font-semibold text-[var(--ink)]">
                            List Alat
                          </span>
                          <span className="block text-[12px] text-[var(--ink-3)] mt-0.5">
                            {diSekreCount} di sekre · {dipinjamCount} dipinjam
                          </span>
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[var(--ink-3)] shrink-0 transition-transform group-hover:translate-x-0.5" />
                    </button>
                  </div>
                </section>

                {/* Subdivisi */}
                <section className="space-y-2.5">
                  <h2 className="section-label px-1">Subdivisi</h2>

                  <div className="grid gap-2.5 sm:grid-cols-2 stagger">
                    {SUBDIVISIONS.map((sub) => {
                      const meta = SUBDIVISION_META[sub];
                      const unlocked = store.isOrganizer || store.isSubdivisionUnlocked(sub);

                      return (
                        <button
                          key={sub}
                          onClick={() => handleOpenSubdivision(sub)}
                          className={`card-modern w-full p-3.5 flex items-center justify-between gap-3 text-left group active:scale-[0.99] ${meta.tone}`}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <span className="tile">
                              <SubdivisionIcon sub={sub} className="w-4 h-4" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-[14px] font-semibold text-[var(--ink)]">
                                {meta.label}
                              </span>
                              <span className="block text-[12px] text-[var(--ink-3)] truncate">
                                {unlocked ? 'Akses terbuka' : 'Butuh password'}
                              </span>
                            </span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {unlocked ? (
                              <LockOpen className="w-3.5 h-3.5 text-[var(--accent)]" />
                            ) : (
                              <Lock className="w-3.5 h-3.5 text-[var(--ink-3)]" />
                            )}
                            <ChevronRight className="w-4 h-4 text-[var(--ink-3)] transition-transform group-hover:translate-x-0.5" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {/* SUBDIVISION / UMUM / JUNDAN LINKS */}
            {currentRoute.page === 'LINKS' &&
              (currentRoute.section !== 'JUNDAN' || store.isOrganizer) && (
                <SubdivisionLinksPage
                  store={store}
                  section={currentRoute.section}
                  onBack={goBack}
                />
              )}

            {/* EQUIPMENT LIST */}
            {currentRoute.page === 'EQUIPMENT_LIST' && (
              <EquipmentListPage
                store={store}
                onBack={goBack}
                onSelectEquipment={(equipmentId) =>
                  pushRoute({ page: 'EQUIPMENT_DETAIL', equipmentId })
                }
                onOpenBooking={() => navigate({ page: 'EQUIPMENT_BOOKING' })}
                onOpenHistory={() => navigate({ page: 'LOAN_HISTORY' })}
              />
            )}

            {/* EQUIPMENT DETAIL */}
            {currentRoute.page === 'EQUIPMENT_DETAIL' && (
              <EquipmentDetailPage
                store={store}
                equipmentId={currentRoute.equipmentId}
                onBack={goBack}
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
                onBack={goBack}
              />
            )}

            {/* LOAN HISTORY */}
            {currentRoute.page === 'LOAN_HISTORY' && (
              <LoanHistoryPage
                store={store}
                filterEquipmentId={currentRoute.filterEquipmentId}
                onBack={goBack}
              />
            )}
          </div>
        </div>
      </div>

      {/* Password Gate Modal */}
      {pendingUnlockSub && (
        <SubdivisionLockModal
          subdivision={pendingUnlockSub}
          onVerify={(pwd) => store.verifySubdivisionPassword(pendingUnlockSub, pwd)}
          onSuccess={() => {
            const target = pendingUnlockSub;
            setPendingUnlockSub(null);
            navigate({ page: 'LINKS', section: target });
          }}
          onClose={() => setPendingUnlockSub(null)}
        />
      )}

      {/* Organizer Password Modal */}
      {showOrganizerModal && (
        <OrganizerLockModal
          isOrganizer={store.isOrganizer}
          onVerify={store.verifyOrganizerPassword}
          onLogout={() => {
            store.logoutOrganizer();
            if (currentRoute.page === 'LINKS' && currentRoute.section === 'JUNDAN') {
              setRouteStack([{ page: 'HOME' }]);
            }
          }}
          onClose={() => setShowOrganizerModal(false)}
        />
      )}
    </div>
  );
}

export default App;
