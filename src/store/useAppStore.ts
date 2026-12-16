import { useEffect, useState } from 'react';
import { SEED_EQUIPMENT, SEED_LINKS, SEED_LOANS } from '../data/seedData';
import {
  Equipment,
  EquipmentCategory,
  EquipmentLoan,
  EquipmentStatus,
  HubLink,
  LinkKind,
  LinkSource,
  LinkStatus,
  Subdivision,
} from '../types';
import { detectLinkKind, getNextStatus } from '../utils/labels';

const STORAGE_KEY = 'ddd_branch_hub_v3';

interface PersistedState {
  links: HubLink[];
  equipment: Equipment[];
  loans: EquipmentLoan[];
}

// Password internal per subdivisi (ubah langsung di sini / env internal)
export const SUBDIVISION_PASSWORDS: Record<Subdivision, string> = {
  DESIGN: 'design26',
  DEKOR: 'dekor26',
  EDITING: 'editing26',
  DOKUM: 'dokum26',
};

const SESSION_UNLOCK_KEY = 'ddd_unlocked_subs_v1';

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
      if (parsed && Array.isArray(parsed.links) && Array.isArray(parsed.equipment)) {
        return {
          links: parsed.links,
          equipment: parsed.equipment,
          loans: Array.isArray(parsed.loans) ? parsed.loans : SEED_LOANS,
        };
      }
    }
  } catch {
    // ignore
  }
  return {
    links: SEED_LINKS,
    equipment: SEED_EQUIPMENT,
    loans: SEED_LOANS,
  };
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

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(SESSION_UNLOCK_KEY);
    setUnlockedSubdivisions([]);
    setState({
      links: SEED_LINKS,
      equipment: SEED_EQUIPMENT,
      loans: SEED_LOANS,
    });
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
  const addLink = (input: {
    section: 'UMUM' | Subdivision;
    title: string;
    url: string;
    kind?: LinkKind;
    source: LinkSource;
    status: LinkStatus;
    dueLabel?: string;
  }) => {
    const normalizedUrl = /^https?:\/\//i.test(input.url) ? input.url : `https://${input.url}`;
    const newLink: HubLink = {
      id: makeId('lnk'),
      section: input.section,
      title: input.title,
      url: normalizedUrl,
      kind: input.kind ?? detectLinkKind(normalizedUrl),
      source: input.source,
      status: input.status,
      dueLabel: input.dueLabel || undefined,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, links: [newLink, ...prev.links] }));
  };

  const cycleLinkStatus = (linkId: string) => {
    setState((prev) => ({
      ...prev,
      links: prev.links.map((l) =>
        l.id === linkId ? { ...l, status: getNextStatus(l.status) } : l
      ),
    }));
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
    resetDemoData,
    isSubdivisionUnlocked,
    verifySubdivisionPassword,
    lockSubdivision,
    addLink,
    cycleLinkStatus,
    deleteLink,
    getEquipmentActiveLoan,
    getEquipmentStatus,
    addEquipment,
    borrowEquipment,
    returnEquipment,
  };
}

export type AppStore = ReturnType<typeof useAppStore>;
