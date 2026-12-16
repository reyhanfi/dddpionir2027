import { useEffect, useState } from 'react';
import {
  Equipment,
  EquipmentCategory,
  EquipmentLoan,
  EquipmentStatus,
  HubLink,
  LinkKind,
  Subdivision,
} from '../types';
import { detectLinkKind } from '../utils/labels';

const STORAGE_KEY = 'ddd_pionir_2027_v1';
const SESSION_UNLOCK_KEY = 'ddd_pionir_2027_unlocked';

// Password internal per subdivisi (ubah langsung di sini atau via env Vite)
export const SUBDIVISION_PASSWORDS: Record<Subdivision, string> = {
  DESIGN: import.meta.env.VITE_PASS_DESIGN || 'design27',
  DEKOR: import.meta.env.VITE_PASS_DEKOR || 'dekor27',
  EDITING: import.meta.env.VITE_PASS_EDITING || 'editing27',
  DOKUM: import.meta.env.VITE_PASS_DOKUM || 'dokum27',
};

interface PersistedState {
  links: HubLink[];
  equipment: Equipment[];
  loans: EquipmentLoan[];
}

const EMPTY_STATE: PersistedState = {
  links: [],
  equipment: [],
  loans: [],
};

function getInitialUnlocked(): Subdivision[] {
  try {
    const raw = sessionStorage.getItem(SESSION_UNLOCK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as Subdivision[];
    }
  } catch {
    // ignore
  }
  return [];
}

function getInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      return {
        links: Array.isArray(parsed.links) ? parsed.links : [],
        equipment: Array.isArray(parsed.equipment) ? parsed.equipment : [],
        loans: Array.isArray(parsed.loans) ? parsed.loans : [],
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
  const [state, setState] = useState<PersistedState>(getInitialState);
  const [unlockedSubdivisions, setUnlockedSubdivisions] =
    useState<Subdivision[]>(getInitialUnlocked);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    try {
      sessionStorage.setItem(SESSION_UNLOCK_KEY, JSON.stringify(unlockedSubdivisions));
    } catch {
      // ignore
    }
  }, [unlockedSubdivisions]);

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
  const addLink = (input: {
    section: 'UMUM' | Subdivision;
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
  };

  const deleteLink = (linkId: string) => {
    setState((prev) => ({
      ...prev,
      links: prev.links.filter((l) => l.id !== linkId),
    }));
  };

  // --- EQUIPMENT ---
  const getEquipmentActiveLoan = (equipmentId: string): EquipmentLoan | undefined => {
    return state.loans.find((l) => l.equipmentId === equipmentId && l.status === 'BORROWED');
  };

  const getEquipmentStatus = (equipmentId: string): EquipmentStatus => {
    return getEquipmentActiveLoan(equipmentId) ? 'DIPINJAM' : 'DI_SEKRE';
  };

  const addEquipment = (input: {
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
    return newEq;
  };

  const deleteEquipment = (equipmentId: string) => {
    setState((prev) => ({
      ...prev,
      equipment: prev.equipment.filter((e) => e.id !== equipmentId),
    }));
  };

  const borrowEquipment = (input: {
    equipmentId: string;
    borrowerName: string;
    pickedUpAt: string;
    dueReturnAt: string;
    pickupConditionNote?: string;
    pickupPhotoUrl: string;
  }) => {
    const newLoan: EquipmentLoan = {
      id: makeId('ln'),
      equipmentId: input.equipmentId,
      borrowerName: input.borrowerName,
      status: 'BORROWED',
      pickedUpAt: input.pickedUpAt,
      dueReturnAt: input.dueReturnAt,
      pickupConditionNote: input.pickupConditionNote || undefined,
      pickupPhotoUrl: input.pickupPhotoUrl,
    };
    setState((prev) => ({ ...prev, loans: [newLoan, ...prev.loans] }));
  };

  const returnEquipment = (input: {
    loanId: string;
    hasIssue: boolean;
    returnConditionNote?: string;
    returnPhotoUrl: string;
  }) => {
    setState((prev) => ({
      ...prev,
      loans: prev.loans.map((l) =>
        l.id === input.loanId
          ? {
              ...l,
              status: input.hasIssue ? 'ISSUE_REPORTED' : 'RETURNED',
              returnedAt: new Date().toISOString(),
              returnConditionNote: input.returnConditionNote || undefined,
              returnPhotoUrl: input.returnPhotoUrl,
            }
          : l
      ),
    }));
  };

  return {
    links: state.links,
    equipment: state.equipment,
    loans: state.loans,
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
  };
}

export type AppStore = ReturnType<typeof useAppStore>;
