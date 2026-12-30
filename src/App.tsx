import React, { useState } from 'react';
import {
  Archive,
  Camera,
  ChevronRight,
  FolderKanban,
  Lock,
  LockOpen,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { SubdivisionIcon } from './components/DomainIcons';
import { EquipmentBookingPage } from './components/EquipmentBookingPage';
import { EquipmentDetailPage } from './components/EquipmentDetailPage';
import { EquipmentListPage } from './components/EquipmentListPage';
import { LoanHistoryPage } from './components/LoanHistoryPage';
import { OrganizerLockModal } from './components/OrganizerLockModal';
import { SubdivisionLinksPage } from './components/SubdivisionLinksPage';
import { SubdivisionLockModal } from './components/SubdivisionLockModal';
import { useAppStore } from './store/useAppStore';
import { RouteView, Subdivision } from './types';
import { SUBDIVISIONS, SUBDIVISION_META } from './utils/labels';

export function App() {
  const store = useAppStore();
  const [routeStack, setRouteStack] = useState<RouteView[]>([{ page: 'HOME' }]);
  const [pendingUnlockSub, setPendingUnlockSub] = useState<Subdivision | null>(null);
  const [showOrganizerModal, setShowOrganizerModal] = useState(false);

  const currentRoute = routeStack[routeStack.length - 1];

  const pushRoute = (next: RouteView) => {
    setRouteStack((prev) => [...prev, next]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = () => {
    setRouteStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : [{ page: 'HOME' }]));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSubdivision = (sub: Subdivision) => {
    if (store.isOrganizer || store.isSubdivisionUnlocked(sub)) {
      pushRoute({ page: 'LINKS', section: sub });
    } else {
      setPendingUnlockSub(sub);
    }
  };

  const diSekreCount = store.equipment.filter(
    (eq) => store.getEquipmentStatus(eq.id) === 'DI_SEKRE'
  ).length;
  const dipinjamCount = store.equipment.length - diSekreCount;

  const isWidePage = currentRoute.page === 'EQUIPMENT_BOOKING';

  return (
    <div className="min-h-screen bg-[#f6f7fb] text-zinc-950">
      <div
        className={`mx-auto px-4 py-7 sm:py-10 transition-all ${
          isWidePage ? 'max-w-3xl' : 'max-w-lg'
        }`}
      >
        {currentRoute.page === 'HOME' && (
          <div className="space-y-5">
            {/* Compact Header (Click to access Organizer role) */}
            <header
              role="button"
              tabIndex={0}
              onClick={() => setShowOrganizerModal(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setShowOrganizerModal(true);
                }
              }}
              className="hero-mesh rounded-3xl p-5 text-white shadow-lg shadow-zinc-900/10 flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition-transform select-none"
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-white/12 ring-1 ring-white/20 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5 text-indigo-300" />
                </div>
                <div>
                  <h1 className="text-lg font-extrabold tracking-tight leading-tight">DDD Hub</h1>
                  <p className="text-xs text-zinc-300 font-medium mt-0.5">PIONIR 2027</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {store.isOrganizer && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400/20 ring-1 ring-amber-300/40 text-amber-200 text-[11px] font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Organizer
                  </span>
                )}

                {store.isCloudConnected && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      store.refreshData();
                    }}
                    disabled={store.loading}
                    title="Sinkronkan data"
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-4 h-4 ${store.loading ? 'animate-spin' : ''}`} />
                  </button>
                )}
              </div>
            </header>

            {store.syncError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
                {store.syncError}
              </div>
            )}

            {/* Organizer-only Bank Link: jundan (above Info & Agenda Umum) */}
            {store.isOrganizer && (
              <button
                onClick={() => pushRoute({ page: 'LINKS', section: 'JUNDAN' })}
                className="w-full card-modern rounded-2xl p-3.5 bg-gradient-to-r from-amber-500/12 via-white to-white flex items-center justify-between gap-3 text-left group transition-all active:scale-[0.99] cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center shrink-0">
                    <Archive className="w-4 h-4" />
                  </div>
                  <p className="text-sm font-bold text-zinc-950 group-hover:text-amber-700 transition-colors">
                    jundan
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-300 group-hover:text-zinc-600" />
              </button>
            )}

            {/* Info & Agenda Umum */}
            <button
              onClick={() => pushRoute({ page: 'LINKS', section: 'UMUM' })}
              className="w-full card-modern rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left group transition-all active:scale-[0.99] cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-zinc-950 text-indigo-300 flex items-center justify-center shrink-0">
                  <FolderKanban className="w-4 h-4" />
                </div>
                <p className="text-sm font-bold text-zinc-950 group-hover:text-indigo-600 transition-colors">
                  Info & Agenda Umum
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-300 group-hover:text-zinc-600" />
            </button>

            {/* 4 SUBDIVISI CARDS (Row Layout + Password Gate) */}
            <section className="space-y-2.5">
              {SUBDIVISIONS.map((sub) => {
                const meta = SUBDIVISION_META[sub];
                const unlocked = store.isOrganizer || store.isSubdivisionUnlocked(sub);

                return (
                  <button
                    key={sub}
                    onClick={() => handleOpenSubdivision(sub)}
                    className={`w-full card-modern rounded-2xl p-3.5 bg-gradient-to-r ${meta.softGradient} flex items-center justify-between gap-3 text-left group transition-all active:scale-[0.99] cursor-pointer`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl ${meta.iconBg} flex items-center justify-center shrink-0`}
                      >
                        <SubdivisionIcon sub={sub} className="w-4 h-4" />
                      </div>
                      <h2 className="text-sm font-bold text-zinc-950 group-hover:text-indigo-600 transition-colors">
                        {meta.label}
                      </h2>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {unlocked ? (
                        <LockOpen className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-zinc-300 group-hover:text-zinc-500" />
                      )}
                      <ChevronRight className="w-4 h-4 text-zinc-300 group-hover:text-zinc-600 group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </button>
                );
              })}
            </section>

            {/* SEPARATOR */}
            <div className="relative py-2 flex items-center justify-center">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t border-zinc-300/80" />
              </div>
              <span className="relative bg-[#f6f7fb] px-3 text-[11px] font-extrabold tracking-widest uppercase text-zinc-400">
                Peralatan
              </span>
            </div>

            {/* EQUIPMENT BRANCH: List Alat */}
            <section>
              <button
                onClick={() => pushRoute({ page: 'EQUIPMENT_LIST' })}
                className="w-full card-modern rounded-2xl p-4 flex items-center justify-between gap-3 text-left group transition-all active:scale-[0.99] cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
                    <Camera className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[15px] font-extrabold text-zinc-950 group-hover:text-emerald-700 transition-colors">
                      List Alat
                    </p>
                    <p className="text-xs text-zinc-400 font-medium mt-0.5">
                      {diSekreCount} di sekre · {dipinjamCount} dipinjam
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-300 group-hover:text-zinc-700" />
              </button>
            </section>
          </div>
        )}

        {/* BRANCH: SUBDIVISION / UMUM / JUNDAN LINKS */}
        {currentRoute.page === 'LINKS' &&
          (currentRoute.section !== 'JUNDAN' || store.isOrganizer) && (
            <SubdivisionLinksPage
              store={store}
              section={currentRoute.section}
              onBack={goBack}
            />
          )}

        {/* BRANCH: EQUIPMENT LIST */}
        {currentRoute.page === 'EQUIPMENT_LIST' && (
          <EquipmentListPage
            store={store}
            onBack={goBack}
            onSelectEquipment={(equipmentId) =>
              pushRoute({ page: 'EQUIPMENT_DETAIL', equipmentId })
            }
            onOpenBooking={() => pushRoute({ page: 'EQUIPMENT_BOOKING' })}
            onOpenHistory={() => pushRoute({ page: 'LOAN_HISTORY' })}
          />
        )}

        {/* BRANCH: EQUIPMENT DETAIL */}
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

        {/* BRANCH: EQUIPMENT BOOKING TIMELINE */}
        {currentRoute.page === 'EQUIPMENT_BOOKING' && (
          <EquipmentBookingPage
            store={store}
            preselectEquipmentId={currentRoute.preselectEquipmentId}
            onBack={goBack}
          />
        )}

        {/* BRANCH: LOAN HISTORY */}
        {currentRoute.page === 'LOAN_HISTORY' && (
          <LoanHistoryPage
            store={store}
            filterEquipmentId={currentRoute.filterEquipmentId}
            onBack={goBack}
          />
        )}
      </div>

      {/* Password Gate Modal */}
      {pendingUnlockSub && (
        <SubdivisionLockModal
          subdivision={pendingUnlockSub}
          onVerify={(pwd) => store.verifySubdivisionPassword(pendingUnlockSub, pwd)}
          onSuccess={() => {
            const target = pendingUnlockSub;
            setPendingUnlockSub(null);
            pushRoute({ page: 'LINKS', section: target });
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
