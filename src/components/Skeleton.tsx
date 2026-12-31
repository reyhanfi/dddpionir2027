import type { ReactNode } from 'react';

function Loading({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  return <div role="status" aria-label={label} className={className}><span className="sr-only">{label}</span><div aria-hidden="true">{children}</div></div>;
}
export function StreakSkeleton() {
  return <Loading label="Memuat progres streak" className="streak-skeleton"><div className="streak-heading"><span className="skeleton sk-streak-label" /></div><div className="streak-row"><div className="streak-number skeleton sk-streak-value" /><div className="daily-play skeleton" /></div></Loading>;
}
export function RankingsSkeleton() {
  return <Loading label="Memuat peringkat" className="rankings-skeleton">{[0, 1, 2].map(i => <div className="sk-rank" key={i}><div className="skeleton sk-avatar" /><div className="skeleton sk-line" /><div className="skeleton sk-score" /></div>)}</Loading>;
}
export function CatalogSkeleton() {
  return <Loading label="Memuat foto absen" className="locket-skeleton"><div className="skeleton locket-skeleton-card" /></Loading>;
}
export function DashboardSkeleton() {
  return <main className="dashboard-skeleton"><Loading label="Memuat dashboard"><div className="sk-header"><div className="skeleton sk-label" /><div className="skeleton sk-avatar" /></div><div className="sk-intro"><div className="skeleton sk-label" /><div className="skeleton sk-line" /></div></Loading><div className="hero-streak-layout"><div className="skeleton sk-hero" /><div className="streak-panel"><StreakSkeleton /></div></div><RankingsSkeleton /></main>;
}

export function PageSkeleton() {
  return <Loading label="Memuat halaman" className="page-skeleton"><div className="skeleton sk-label" /><div className="skeleton sk-line" /><div className="skeleton sk-page-card" /></Loading>;
}
