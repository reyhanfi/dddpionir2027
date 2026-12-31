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
import { detectLinkKind } from '../utils/labels';
import { useAccount } from './AccountContext';
import { canAccessLinkSection, hasSignedInProfile, requireSignedInProfile } from '../utils/access';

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

  const fetchFromSupabase = useCallback(async () => {
    const revision = ++fetchRevision.current;
    const userId = activeAccount.current;
    if (!supabase || !authorized || !userId) { setState(EMPTY_STATE); setLoading(false); setSyncError(null); return; }
    setLoading(true);
    setSyncError(null);
    try {
      const [linksRes, eqRes, loansRes, bookingsRes] = await Promise.all([
        supabase.from('hub_links').select('*').order('created_at', { ascending: false }),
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
    const normalizedUrl = /^https?:\/\//i.test(input.url) ? input.url : `https://${input.url}`;
    const newLink: HubLink = {
      id: makeId('lnk'),
      section: input.section,
      title: input.title,
      url: normalizedUrl,
      kind: input.kind ?? detectLinkKind(normalizedUrl),
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({ ...prev, links: [newLink, ...prev.links] }));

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
        setSyncError(`Gagal simpan link: ${error.message}`);
        fetchFromSupabase();
      }
    }
  };

  const deleteLink = async (linkId: string) => {
    requireAccount();
    setState((prev) => ({
      ...prev,
      links: prev.links.filter((l) => l.id !== linkId),
    }));

    if (supabase) {
      const { error } = await supabase.from('hub_links').delete().eq('id', linkId);
      if (error) {
        setSyncError(`Gagal hapus link: ${error.message}`);
        fetchFromSupabase();
      }
    }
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

    setState((prev) => ({ ...prev, equipment: [newEq, ...prev.equipment] }));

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
        setSyncError(`Gagal tambah alat: ${error.message}`);
        fetchFromSupabase();
      }
    }
    return newEq;
  };

  const deleteEquipment = async (equipmentId: string) => {
    requireAccount();
    if (!supabase) throw new Error('Layanan akun belum tersedia.');
    const { error } = await supabase.from('equipment').delete().eq('id', equipmentId);
    if (error) throw new Error('Gagal menghapus alat. Coba lagi.');
    requireAccount();
    setState(prev => ({ ...prev, equipment: prev.equipment.filter(item => item.id !== equipmentId), loans: prev.loans.filter(item => item.equipmentId !== equipmentId), bookings: prev.bookings.filter(item => item.equipmentId !== equipmentId) }));
  };

  const borrowEquipment = async (input: {
    equipmentId: string;
    borrowerName: string;
    pickedUpAt: string;
    dueReturnAt: string;
    pickupConditionNote?: string;
    pickupPhotoUrl: string;
  }) => {
    requireAccount();
    const conflict = conflictingBooking(state.bookings, input.equipmentId, input.pickedUpAt, input.dueReturnAt, input.borrowerName);
    if (conflict) throw new Error(`Jadwal bertabrakan dengan booking ${conflict.bookerName}. Pilih waktu lain.`);
    if (getEquipmentActiveLoan(input.equipmentId)) throw new Error('Alat masih dipinjam.');
    const publicPhotoUrl = await uploadEquipmentPhoto(input.pickupPhotoUrl, 'pickup');
    requireAccount();
    const newLoan: EquipmentLoan = {
      id: makeId('ln'),
      equipmentId: input.equipmentId,
      borrowerName: input.borrowerName,
      status: 'BORROWED',
      pickedUpAt: input.pickedUpAt,
      dueReturnAt: input.dueReturnAt,
      pickupConditionNote: input.pickupConditionNote || undefined,
      pickupPhotoUrl: publicPhotoUrl,
    };

    if (supabase) {
      const { error } = await supabase.from('equipment_loans').insert({
        id: newLoan.id,
        equipment_id: newLoan.equipmentId,
        borrower_name: newLoan.borrowerName,
        status: newLoan.status,
        picked_up_at: newLoan.pickedUpAt,
        due_return_at: newLoan.dueReturnAt,
        pickup_condition_note: newLoan.pickupConditionNote ?? null,
        pickup_photo_url: newLoan.pickupPhotoUrl,
      });
      if (error) {
        throw new Error(`Gagal simpan peminjaman: ${error.message}`);
      }
    }

    setState((prev) => ({ ...prev, loans: [newLoan, ...prev.loans] }));
  };

  const returnEquipment = async (input: {
    loanId: string;
    hasIssue: boolean;
    returnConditionNote?: string;
    returnPhotoUrl: string;
  }) => {
    requireAccount();
    const publicPhotoUrl = await uploadEquipmentPhoto(input.returnPhotoUrl, 'return');
    requireAccount();
    const returnedAt = new Date().toISOString();
    const nextStatus = input.hasIssue ? 'ISSUE_REPORTED' : 'RETURNED';

    if (supabase) {
      const { error } = await supabase
        .from('equipment_loans')
        .update({
          status: nextStatus,
          returned_at: returnedAt,
          return_condition_note: input.returnConditionNote ?? null,
          return_photo_url: publicPhotoUrl,
        })
        .eq('id', input.loanId);
      if (error) {
        throw new Error(`Gagal simpan pengembalian: ${error.message}`);
      }
    }

    setState((prev) => ({
      ...prev,
      loans: prev.loans.map((l) =>
        l.id === input.loanId
          ? {
              ...l,
              status: nextStatus,
              returnedAt,
              returnConditionNote: input.returnConditionNote || undefined,
              returnPhotoUrl: publicPhotoUrl,
            }
          : l
      ),
    }));
  };

  // --- BOOKINGS ---
  const addBooking = async (input: {
    equipmentId: string;
    bookerName: string;
    purpose: string;
    startAt: string;
    endAt: string;
  }) => {
    requireAccount();
    const newBooking: EquipmentBooking = {
      id: makeId('bk'),
      ...input,
      createdAt: new Date().toISOString(),
    };

    if (supabase) {
      const { error } = await supabase.from('equipment_bookings').insert({
        id: newBooking.id,
        equipment_id: newBooking.equipmentId,
        booker_name: newBooking.bookerName,
        purpose: newBooking.purpose,
        start_at: newBooking.startAt,
        end_at: newBooking.endAt,
        created_at: newBooking.createdAt,
      });
      if (error) {
        throw new Error(`Gagal simpan booking: ${error.message}`);
      }
    }

    setState((prev) => ({
      ...prev,
      bookings: [...prev.bookings, newBooking].sort((a, b) => a.startAt.localeCompare(b.startAt)),
    }));
  };

  const deleteBooking = async (bookingId: string) => {
    requireAccount();
    if (!supabase) throw new Error('Layanan akun belum tersedia.');
    const { error } = await supabase.from('equipment_bookings').delete().eq('id', bookingId);
    if (error) throw new Error('Gagal membatalkan booking. Coba lagi.');
    requireAccount();
    setState(prev => ({ ...prev, bookings: prev.bookings.filter(item => item.id !== bookingId) }));
  };

  return {
    links: state.links.filter(link => canAccessLinkSection(account.profile, link.section)),
    equipment: authorized ? state.equipment : [],
    loans: authorized ? state.loans : [],
    bookings: authorized ? state.bookings : [],
    loading,
    syncError,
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
