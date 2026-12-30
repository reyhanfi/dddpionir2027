import { useCallback, useEffect, useState } from 'react';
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

const STORAGE_KEY = 'ddd_pionir_2027_v1';
const DEVICE_UNLOCK_KEY = 'ddd_pionir_2027_device_unlocked';
const ORGANIZER_UNLOCK_KEY = 'ddd_pionir_2027_organizer_unlocked';

// Password internal per subdivisi & organizer (ubah di sini atau via Environment Variables Vercel)
export const SUBDIVISION_PASSWORDS: Record<Subdivision, string> = {
  DESIGN: import.meta.env.VITE_PASS_DESIGN || 'design27',
  DEKOR: import.meta.env.VITE_PASS_DEKOR || 'dekor27',
  EDITING: import.meta.env.VITE_PASS_EDITING || 'editing27',
  DOKUM: import.meta.env.VITE_PASS_DOKUM || 'dokum27',
};

export const ORGANIZER_PASSWORD: string =
  import.meta.env.VITE_PASS_ORGANIZER || 'organizer27';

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

function getInitialUnlocked(): Subdivision[] {
  try {
    const raw = localStorage.getItem(DEVICE_UNLOCK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as Subdivision[];
    }
  } catch {
    // ignore
  }
  return [];
}

function getInitialOrganizer(): boolean {
  try {
    return localStorage.getItem(ORGANIZER_UNLOCK_KEY) === 'true';
  } catch {
    return false;
  }
}

function getLocalState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        links: Array.isArray(parsed.links) ? parsed.links : [],
        equipment: Array.isArray(parsed.equipment) ? parsed.equipment : [],
        loans: Array.isArray(parsed.loans) ? parsed.loans : [],
        bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
      };
    }
  } catch {
    // ignore
  }
  return EMPTY_STATE;
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function useAppStore() {
  const [state, setState] = useState<PersistedState>(() =>
    isSupabaseConfigured ? EMPTY_STATE : getLocalState()
  );
  const [unlockedSubdivisions, setUnlockedSubdivisions] =
    useState<Subdivision[]>(getInitialUnlocked);
  const [isOrganizer, setIsOrganizer] = useState<boolean>(getInitialOrganizer);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [syncError, setSyncError] = useState<string | null>(null);

  const fetchFromSupabase = useCallback(async () => {
    if (!supabase) return;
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

      setState({ links, equipment, loans, bookings });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal sinkronisasi ke Supabase';
      setSyncError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) return;
    fetchFromSupabase();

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
      client.removeChannel(channel);
    };
  }, [fetchFromSupabase]);

  // Persist locally only when running without Supabase
  useEffect(() => {
    if (isSupabaseConfigured) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(DEVICE_UNLOCK_KEY, JSON.stringify(unlockedSubdivisions));
    } catch {
      // ignore
    }
  }, [unlockedSubdivisions]);

  useEffect(() => {
    try {
      if (isOrganizer) {
        localStorage.setItem(ORGANIZER_UNLOCK_KEY, 'true');
      } else {
        localStorage.removeItem(ORGANIZER_UNLOCK_KEY);
      }
    } catch {
      // ignore
    }
  }, [isOrganizer]);

  // --- ORGANIZER ROLE ---
  const verifyOrganizerPassword = (inputPassword: string): boolean => {
    if (inputPassword.trim() === ORGANIZER_PASSWORD) {
      setIsOrganizer(true);
      return true;
    }
    return false;
  };

  const logoutOrganizer = () => {
    setIsOrganizer(false);
  };

  // --- SUBDIVISION PASSWORDS ---
  const isSubdivisionUnlocked = (sub: Subdivision): boolean => {
    return unlockedSubdivisions.includes(sub);
  };

  const verifySubdivisionPassword = (sub: Subdivision, inputPassword: string): boolean => {
    if (inputPassword.trim() === SUBDIVISION_PASSWORDS[sub]) {
      setUnlockedSubdivisions((prev) => (prev.includes(sub) ? prev : [...prev, sub]));
      return true;
    }
    return false;
  };

  const lockSubdivision = (sub: Subdivision) => {
    setUnlockedSubdivisions((prev) => prev.filter((s) => s !== sub));
  };

  // --- LINKS ---
  const addLink = async (input: {
    section: LinkSection;
    title: string;
    url: string;
    kind?: LinkKind;
  }) => {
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
    return getEquipmentActiveLoan(equipmentId) ? 'DIPINJAM' : 'DI_SEKRE';
  };

  const addEquipment = async (input: {
    name: string;
    category: EquipmentCategory;
    ownerName: string;
    ownerContact?: string;
    accessoriesList?: string;
  }) => {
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
    setState((prev) => ({
      ...prev,
      equipment: prev.equipment.filter((e) => e.id !== equipmentId),
      loans: prev.loans.filter((l) => l.equipmentId !== equipmentId),
      bookings: prev.bookings.filter((b) => b.equipmentId !== equipmentId),
    }));

    if (supabase) {
      const { error } = await supabase.from('equipment').delete().eq('id', equipmentId);
      if (error) {
        setSyncError(`Gagal hapus alat: ${error.message}`);
        fetchFromSupabase();
      }
    }
  };

  const borrowEquipment = async (input: {
    equipmentId: string;
    borrowerName: string;
    pickedUpAt: string;
    dueReturnAt: string;
    pickupConditionNote?: string;
    pickupPhotoUrl: string;
  }) => {
    const publicPhotoUrl = await uploadEquipmentPhoto(input.pickupPhotoUrl, 'pickup');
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
    const publicPhotoUrl = await uploadEquipmentPhoto(input.returnPhotoUrl, 'return');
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
    setState((prev) => ({
      ...prev,
      bookings: prev.bookings.filter((b) => b.id !== bookingId),
    }));

    if (supabase) {
      const { error } = await supabase.from('equipment_bookings').delete().eq('id', bookingId);
      if (error) {
        setSyncError(`Gagal hapus booking: ${error.message}`);
        fetchFromSupabase();
      }
    }
  };

  return {
    links: state.links,
    equipment: state.equipment,
    loans: state.loans,
    bookings: state.bookings,
    loading,
    syncError,
    isCloudConnected: isSupabaseConfigured,
    refreshData: fetchFromSupabase,
    isOrganizer,
    verifyOrganizerPassword,
    logoutOrganizer,
    isSubdivisionUnlocked,
    verifySubdivisionPassword,
    lockSubdivision,
    addLink,
    deleteLink,
    getEquipmentActiveLoan,
    getEquipmentStatus,
    addEquipment,
    deleteEquipment,
    borrowEquipment,
    returnEquipment,
    addBooking,
    deleteBooking,
  };
}

export type AppStore = ReturnType<typeof useAppStore>;
