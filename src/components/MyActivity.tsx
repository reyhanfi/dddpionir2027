import { useState } from 'react';
import { CalendarRange, Clock, PackageCheck, ArrowRight, AlertTriangle } from 'lucide-react';
import type { AppStore } from '../store/useAppStore';
import type { RouteView } from '../types';
import { myEquipmentActivity } from '../utils/bookingFlow';
import { formatBookingRange } from '../utils/bookingCalendar';
import { ConfirmDialog } from './ConfirmDialog';

export function MyActivity({ store, compact = false, onNavigate }: { store: AppStore; compact?: boolean; onNavigate: (route: RouteView) => void }) {
  const [cancel, setCancel] = useState<string | null>(null);
  const activity = myEquipmentActivity(store.bookings, store.loans, store.currentMemberId ?? '');
  const overdue = activity.loans.filter(l => new Date(l.dueReturnAt).getTime() < Date.now()).length;
  const name = (id: string) => store.equipment.find(eq => eq.id === id)?.name ?? 'Alat';
  const visibleLoans = compact ? activity.loans.slice(0, 2) : activity.loans;
  const visibleBookings = compact ? activity.bookings.slice(0, 2) : activity.bookings;
  return <section className="my-activity" aria-labelledby={compact ? 'activity-home-title' : 'activity-title'}>
    <div className="activity-heading"><div><h2 id={compact ? 'activity-home-title' : 'activity-title'}>Aktivitas saya</h2><p>Booking dan barang yang perlu kamu tindak lanjuti.</p></div>{compact && <button type="button" className="btn btn-ghost" onClick={() => onNavigate({ page: 'MY_ACTIVITY' })}>Lihat semua<ArrowRight size={16} /></button>}</div>
    {store.loading && !store.equipment.length ? <div className="activity-summary" role="status" aria-label="Memuat aktivitas">{[1,2,3].map(n => <div key={n} className="skeleton activity-skeleton" />)}</div> : <>
      <div className="activity-summary">
        <div><CalendarRange size={18} /><strong>{activity.bookings.length}</strong><span>Booking aktif</span></div>
        <div><PackageCheck size={18} /><strong>{activity.loans.length}</strong><span>Sedang dipinjam</span></div>
        <div data-overdue={overdue > 0 || undefined}><AlertTriangle size={18} /><strong>{overdue}</strong><span>Lewat rencana kembali</span></div>
      </div>
      {activity.loans.length + activity.bookings.length === 0 ? <div className="activity-empty"><p>Belum ada aktivitas aktif. Cari barang dan pilih jadwal peminjamanmu.</p><button type="button" className="btn btn-secondary" onClick={() => onNavigate({ page: 'EQUIPMENT_LIST' })}>Cari alat</button></div> : <div className="activity-items">
        {visibleLoans.map(loan => <article key={loan.id} className="activity-item" data-overdue={new Date(loan.dueReturnAt).getTime() < Date.now() || undefined}>
          <div className="activity-item-head"><h3>{name(loan.equipmentId)}</h3><span className="tag" data-tone={new Date(loan.dueReturnAt).getTime() < Date.now() ? 'crit' : 'warn'}>{new Date(loan.dueReturnAt).getTime() < Date.now() ? 'Terlambat' : 'Dipinjam'}</span></div>
          <p><Clock size={15} />{formatBookingRange(loan.pickedUpAt, loan.dueReturnAt)}</p><small>Waktu akhir adalah rencana pengembalian; status tetap dipinjam sampai dikonfirmasi.</small>
          <button type="button" className="btn btn-primary" onClick={() => onNavigate({ page: 'EQUIPMENT_DETAIL', equipmentId: loan.equipmentId, returnLoanId: loan.id })}>Kembalikan barang</button>
        </article>)}
        {visibleBookings.map(booking => <article key={booking.id} className="activity-item">
          <div className="activity-item-head"><h3>{name(booking.equipmentId)}</h3><span className="tag" data-tone="info">Booking</span></div>
          <p><CalendarRange size={15} />{formatBookingRange(booking.startAt, booking.endAt)}</p><small>{booking.purpose}</small>
          <div className="activity-actions"><button type="button" className="btn btn-primary" onClick={() => onNavigate({ page: 'EQUIPMENT_DETAIL', equipmentId: booking.equipmentId, pickupBookingId: booking.id })}>Konfirmasi pengambilan</button><button type="button" className="btn btn-ghost" onClick={() => setCancel(booking.id)}>Batalkan</button></div>
        </article>)}
      </div>}
      {!compact && activity.history.length > 0 && <button type="button" className="btn btn-secondary" onClick={() => onNavigate({ page: 'LOAN_HISTORY' })}>Lihat riwayat peminjaman</button>}
    </>}
    {cancel && <ConfirmDialog title="Batalkan booking?" message="Jadwal booking ini akan dilepas. Pembatalan tidak menghapus riwayat peminjaman." confirmLabel="Ya, batalkan booking" onConfirm={() => store.deleteBooking(cancel)} onClose={() => setCancel(null)} />}
  </section>;
}
