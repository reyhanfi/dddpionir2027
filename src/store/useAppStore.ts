import { parseDateTime } from '../utils/dateTime';
import { equipmentAvailability, conflictingBooking } from '../utils/equipmentAvailability';
import { useCallback, useEffect, useRef, useState } from 'react';
import { isSupabaseConfigured, supabase, uploadEquipmentPhoto } from '../lib/supabase';
import {
  Equipment,
  EquipmentBooking,
  EquipmentCategory,
  EquipmentLoan,
  EquipmentStatus,
  HubLink,
  LinkKind,
  LinkSection,
  Subdivision,
} from '../types';
import { canManageRecord, isReserved, timeRangeError } from '../utils/bookingFlow';
import { detectLinkKind } from '../utils/labels';
import { useAccount } from './AccountContext';
import { canAccessLinkSection, canAddLinkSection, hasSignedInProfile, requireSignedInProfile } from '../utils/access';

interface PersistedState {
  links: HubLink[];
  equipment: Equipment[];
  loans: EquipmentLoan[];
  bookings: EquipmentBooking[];
}

const EMPTY_STATE: PersistedState = {
  links: [],
  equipment: [],
  loans: [],
  bookings: [],
};

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function useAppStore() {
  const account = useAccount();
  const authorized = hasSignedInProfile(account.user, account.profile);
  const [state, setState] = useState<PersistedState>(EMPTY_STATE);
  const isOrganizer = authorized && account.profile?.isOrganizer === true;
  const fetchRevision = useRef(0);
  const activeAccount = useRef<string | null>(null);
  activeAccount.current = authorized ? account.user!.id : null;
  const requireAccount = () => {
    requireSignedInProfile(account.user, account.profile);
    if (activeAccount.current !== account.user?.id) throw new Error('Sesi akun berubah. Silakan masuk kembali.');
  };
  const [availabilityTime, setAvailabilityTime] = useState(Date.now);
  useEffect(() => {
    if (!authorized) return;
    const update = () => setAvailabilityTime(Date.now());
    update();
    const timer = window.setInterval(update, 30000);
    document.addEventListener('visibilitychange', update);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', update); };
  }, [authorized]);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  useEffect(() => { if (!notice) return; const timer = window.setTimeout(() => setNotice(''), 6000); return () => window.clearTimeout(timer); }, [notice]);
  const announce = (message: string) => setNotice(message);


  const fetchFromSupabase = useCallback(async () => {
    const revision = ++fetchRevision.current;
    const userId = activeAccount.current;
    if (!supabase || !authorized || !userId) { setState(EMPTY_STATE); setLoading(false); setSyncError(null); return; }
    setLoading(true);
    setSyncError(null);
    try {
      const [linksRes, eqRes, loansRes, bookingsRes] = await Promise.all([
        supabase.from('hub_links').select('*').neq('section', 'JUNDAN').order('created_at', { ascending: false }),
        supabase.from('equipment').select('*').order('created_at', { ascending: false }),
        supabase.from('equipment_loans').select('*').order('created_at', { ascending: false }),
        supabase.from('equipment_bookings').select('*').order('start_at', { ascending: true }),
      ]);

      if (linksRes.error) throw linksRes.error;
      if (eqRes.error) throw eqRes.error;
      if (loansRes.error) throw loansRes.error;
      if (bookingsRes.error) throw bookingsRes.error;

      const links: HubLink[] = (linksRes.data ?? []).map((row) => ({
        id: row.id,
        section: row.section,
        title: row.title,
        url: row.url,
        kind: row.kind,
        createdAt: row.created_at,
      }));

      const equipment: Equipment[] = (eqRes.data ?? []).map((row) => ({
        id: row.id,
        name: row.name,
        category: row.category,
        ownerName: row.owner_name,
        ownerContact: row.owner_contact ?? undefined,
        accessoriesList: row.accessories_list ?? undefined,
        createdAt: row.created_at,
      }));

      const loans: EquipmentLoan[] = (loansRes.data ?? []).map((row) => ({
        id: row.id,
        equipmentId: row.equipment_id,
        borrowerName: row.borrower_name,
        borrowerId: row.borrower_id ?? undefined,
        bookingId: row.booking_id ?? undefined,
        status: row.status,
        pickedUpAt: row.picked_up_at,
        dueReturnAt: row.due_return_at,
        returnedAt: row.returned_at ?? undefined,
        pickupConditionNote: row.pickup_condition_note ?? undefined,
        pickupPhotoUrl: row.pickup_photo_url,
        returnConditionNote: row.return_condition_note ?? undefined,
        returnPhotoUrl: row.return_photo_url ?? undefined,
      }));

      const bookings: EquipmentBooking[] = (bookingsRes.data ?? []).map((row) => ({
        id: row.id,
        equipmentId: row.equipment_id,
        bookerName: row.booker_name,
        bookerId: row.booker_id ?? undefined,
        status: row.status ?? 'RESERVED',
        purpose: row.purpose,
        startAt: row.start_at,
        endAt: row.end_at,
        createdAt: row.created_at,
      }));

      if (revision !== fetchRevision.current || activeAccount.current !== userId) return;
      setState({ links, equipment, loans, bookings });
    } catch (err) {
      if (revision !== fetchRevision.current || activeAccount.current !== userId) return;
      const msg = err instanceof Error ? err.message : 'Gagal sinkronisasi ke Supabase';
      setSyncError(msg);
    } finally {
      if (revision === fetchRevision.current && activeAccount.current === userId) setLoading(false);
    }
  }, [authorized, account.user?.id, account.profile?.subdivision, account.profile?.isOrganizer]);

  useEffect(() => {
    const client = supabase;
    if (!authorized || !client) { void fetchFromSupabase(); return; }
    void fetchFromSupabase();

    // Realtime subscription: auto-update across all connected devices
    const channel = client
      .channel('ddd-hub-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'hub_links' }, () => {
        fetchFromSupabase();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'equipment' }, () => {
        fetchFromSupabase();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'equipment_loans' }, () => {
        fetchFromSupabase();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'equipment_bookings' }, () => {
        fetchFromSupabase();
      })
      .subscribe();

    const handleVisible = () => {
      if (document.visibilityState === 'visible') {
        fetchFromSupabase();
      }
    };
    document.addEventListener('visibilitychange', handleVisible);

    return () => {
      document.removeEventListener('visibilitychange', handleVisible);
      fetchRevision.current++;
      void client.removeChannel(channel);
    };
  }, [fetchFromSupabase]);

  useEffect(() => { setState(EMPTY_STATE); }, [account.user?.id, authorized]);

  // --- LINKS ---
  const addLink = async (input: {
    section: LinkSection;
    title: string;
    url: string;
    kind?: LinkKind;
  }) => {
    requireAccount();
    if (!canAddLinkSection(account.profile, input.section)) throw new Error('Kamu hanya memiliki akses lihat pada subdivisi ini.');
    const normalizedUrl = /^https?:\/\//i.test(input.url) ? input.url : `https://${input.url}`;
    try { const target = new URL(normalizedUrl); if (!['https:', 'http:'].includes(target.protocol)) throw new Error(); } catch { throw new Error('Isi alamat tautan yang valid, misalnya https://docs.google.com/...'); }
    const newLink: HubLink = {
      id: makeId('lnk'),
      section: input.section,
      title: input.title,
      url: normalizedUrl,
      kind: input.kind ?? detectLinkKind(normalizedUrl),
      createdAt: new Date().toISOString(),
    };

    if (supabase) {
      const { error } = await supabase.from('hub_links').insert({
        id: newLink.id,
        section: newLink.section,
        title: newLink.title,
        url: newLink.url,
        kind: newLink.kind,
        created_at: newLink.createdAt,
      });
      if (error) {
        throw new Error('Tautan belum tersimpan. Periksa aksesmu dan coba lagi.');
      }
    }
    requireAccount();
    setState(prev => ({ ...prev, links: [newLink, ...prev.links] }));
    announce('Tautan berhasil ditambahkan.');
  };

  const deleteLink = async (linkId: string) => {
    requireAccount();
    if (!isOrganizer || !supabase) throw new Error('Hanya admin yang dapat menghapus tautan.');
    const { error } = await supabase.from('hub_links').delete().eq('id', linkId);
    if (error) throw new Error('Tautan belum dihapus. Coba lagi.');
    requireAccount();
    setState(prev => ({ ...prev, links: prev.links.filter(l => l.id !== linkId) }));
    announce('Tautan dihapus.');
  };

  // --- EQUIPMENT ---
  const getEquipmentActiveLoan = (equipmentId: string): EquipmentLoan | undefined => {
    return state.loans.find((l) => l.equipmentId === equipmentId && l.status === 'BORROWED');
  };

  const getEquipmentStatus = (equipmentId: string): EquipmentStatus => {
    return equipmentAvailability(equipmentId, state.loans, state.bookings, availabilityTime).status;
  };

  const getEquipmentBooking = (equipmentId: string) => equipmentAvailability(equipmentId, state.loans, state.bookings, availabilityTime).booking;

  const addEquipment = async (input: {
    name: string;
    category: EquipmentCategory;
    ownerName: string;
    ownerContact?: string;
    accessoriesList?: string;
  }) => {
    requireAccount();
    const newEq: Equipment = {
      id: makeId('eq'),
      ...input,
      createdAt: new Date().toISOString(),
    };

    if (supabase) {
      const { error } = await supabase.from('equipment').insert({
        id: newEq.id,
        name: newEq.name,
        category: newEq.category,
        owner_name: newEq.ownerName,
        owner_contact: newEq.ownerContact ?? null,
        accessories_list: newEq.accessoriesList ?? null,
        created_at: newEq.createdAt,
      });
      if (error) {
        throw new Error('Barang belum tersimpan. Periksa koneksi dan coba lagi.');
      }
    }
    requireAccount();
    setState(prev => ({ ...prev, equipment: [newEq, ...prev.equipment] }));
    announce('Barang berhasil ditambahkan.');
    return newEq;
  };

  const deleteEquipment = async (equipmentId: string) => {
    requireAccount();
    if (!isOrganizer) throw new Error('Hanya admin yang dapat menghapus barang.');
    if (!supabase) throw new Error('Layanan akun belum tersedia.');
    const { error } = await supabase.from('equipment').delete().eq('id', equipmentId);
    if (error) throw new Error('Gagal menghapus alat. Coba lagi.');
    requireAccount();
    setState(prev => ({ ...prev, equipment: prev.equipment.filter(item => item.id !== equipmentId), loans: prev.loans.filter(item => item.equipmentId !== equipmentId), bookings: prev.bookings.filter(item => item.equipmentId !== equipmentId) }));
  };

  const operation = async (args: Record<string, unknown>) => {
    requireAccount();
    if (!supabase) throw new Error('Layanan akun belum tersedia.');
    const { data, error } = await supabase.rpc('ddd_equipment_action', args);
    if (error) {
      if (error.code === 'PGRST202' || error.code === '42883') throw new Error('Alur peminjaman belum siap. Minta admin menjalankan migrasi equipment-account-flow.sql.');
      throw new Error(error.message || 'Permintaan belum tersimpan. Coba lagi.');
    }
    requireAccount();
    return data;
  };
  const discardUpload = async (reference: string) => {
    const prefix = `storage://equipment-photos/${account.user?.id}/`;
    if (supabase && reference.startsWith(prefix)) {
      try { await supabase.storage.from('equipment-photos').remove([reference.replace('storage://equipment-photos/', '')]); } catch { /* Only a new, unreferenced upload is eligible for cleanup. */ }
    }
  };
  const borrowEquipment = async (input: {
    equipmentId: string; bookingId?: string; borrowerName?: string;
    pickedUpAt: string; dueReturnAt: string; pickupConditionNote?: string; pickupPhotoUrl: string;
  }) => {
    requireAccount();
    const rangeError = timeRangeError(input.pickedUpAt, input.dueReturnAt, true);
    if (rangeError) throw new Error(rangeError);
    const reservation = input.bookingId ? state.bookings.find(b => b.id === input.bookingId) : undefined;
    if (input.bookingId && (!reservation || !isReserved(reservation) || !canManageRecord(reservation.bookerId, account.user?.id, isOrganizer))) throw new Error('Booking tidak dapat diambil dari akun ini.');
    const conflict = conflictingBooking(state.bookings, input.equipmentId, input.pickedUpAt, input.dueReturnAt, input.bookingId);
    if (conflict) throw new Error(`Jadwal bertabrakan dengan booking ${conflict.bookerName}. Pilih waktu lain.`);
    if (getEquipmentActiveLoan(input.equipmentId)) throw new Error('Alat masih dipinjam.');
    const photo = await uploadEquipmentPhoto(input.pickupPhotoUrl, 'pickup');
    try {
      await operation({ p_action: 'borrow', p_id: makeId('ln'), p_equipment_id: input.equipmentId,
        p_booking_id: input.bookingId ?? null, p_start: parseDateTime(input.pickedUpAt).toISOString(),
        p_end: parseDateTime(input.dueReturnAt).toISOString(), p_photo: photo, p_note: input.pickupConditionNote ?? null });
    } catch (error) { await discardUpload(photo); throw error; }
    announce('Pengambilan tercatat. Barang sekarang berstatus Dipinjam.');
    await fetchFromSupabase();
  };
  const returnEquipment = async (input: { loanId: string; hasIssue: boolean; returnConditionNote?: string; returnPhotoUrl: string }) => {
    requireAccount();
    const loan = state.loans.find(l => l.id === input.loanId);
    if (!loan || !canManageRecord(loan.borrowerId, account.user?.id, isOrganizer)) throw new Error('Hanya peminjam atau admin yang dapat mengembalikan barang.');
    if (input.hasIssue && !input.returnConditionNote?.trim()) throw new Error('Jelaskan masalah barang pada catatan kondisi.');
    const photo = await uploadEquipmentPhoto(input.returnPhotoUrl, 'return');
    try { await operation({ p_action: 'return', p_id: input.loanId, p_photo: photo, p_note: input.returnConditionNote ?? null, p_issue: input.hasIssue }); }
    catch (error) { await discardUpload(photo); throw error; }
    announce(input.hasIssue ? 'Pengembalian dan laporan masalah tersimpan.' : 'Pengembalian tersimpan. Terima kasih sudah menjaga alat.');
    await fetchFromSupabase();
  };
  const addBooking = async (input: { equipmentId: string; bookerName?: string; purpose: string; startAt: string; endAt: string }) => {
    requireAccount();
    const rangeError = timeRangeError(input.startAt, input.endAt);
    if (rangeError) throw new Error(rangeError);
    await operation({ p_action: 'book', p_id: makeId('bk'), p_equipment_id: input.equipmentId,
      p_start: parseDateTime(input.startAt).toISOString(), p_end: parseDateTime(input.endAt).toISOString(), p_purpose: input.purpose.trim() });
    announce('Booking tersimpan. Konfirmasikan pengambilan saat barang diambil.');
    await fetchFromSupabase();
  };
  const deleteBooking = async (bookingId: string) => {
    requireAccount();
    const booking = state.bookings.find(b => b.id === bookingId);
    if (!booking || !canManageRecord(booking.bookerId, account.user?.id, isOrganizer)) throw new Error('Hanya pemesan atau admin yang dapat membatalkan booking.');
    await operation({ p_action: 'cancel', p_id: bookingId });
    announce('Booking dibatalkan. Jadwalnya kembali tersedia.');
    await fetchFromSupabase();
  };

  return {
    links: state.links.filter(link => canAccessLinkSection(account.profile, link.section)),
    equipment: authorized ? state.equipment : [],
    loans: authorized ? state.loans : [],
    bookings: authorized ? state.bookings : [],
    loading,
    syncError,
    notice,
    dismissNotice: () => setNotice(''),
    currentMemberId: account.user?.id,
    currentMemberName: account.profile?.name ?? '',
    isCloudConnected: isSupabaseConfigured,
    refreshData: fetchFromSupabase,
    isOrganizer,
    addLink,
    deleteLink,
    getEquipmentActiveLoan,
    getEquipmentStatus,
    getEquipmentBooking,
    addEquipment,
    deleteEquipment,
    borrowEquipment,
    returnEquipment,
    addBooking,
    deleteBooking,
  };
}

export type AppStore = ReturnType<typeof useAppStore>;
