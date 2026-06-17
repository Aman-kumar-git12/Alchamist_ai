import { create } from 'zustand';
import { JsonValue } from '../types/protocol';
import { loadFromStorage, saveToStorage, StorageKeys } from '../lib/localStorage';

export interface ContextSnapshot {
  id: string; // usually msg seq
  timestamp: number;
  data: JsonValue;
}

interface ContextState {
  snapshots: ContextSnapshot[];
  currentSnapshotIndex: number;
  hydrated: boolean;
  hydrate: () => void;
  addSnapshot: (snapshot: ContextSnapshot) => void;
  setCurrentSnapshotIndex: (index: number) => void;
  clearSnapshots: () => void;
}

export const useContextStore = create<ContextState>((set) => ({
  snapshots: [],
  currentSnapshotIndex: -1,
  hydrated: false,
  hydrate: () => {
    const saved = loadFromStorage<ContextSnapshot[]>(StorageKeys.CONTEXT_SNAPSHOTS, []);
    set({
      snapshots: saved,
      currentSnapshotIndex: saved.length > 0 ? saved.length - 1 : -1,
      hydrated: true,
    });
  },
  addSnapshot: (snapshot) => set((state) => {
    const next = [...state.snapshots, snapshot];
    saveToStorage(StorageKeys.CONTEXT_SNAPSHOTS, next);
    return {
      snapshots: next,
      currentSnapshotIndex: state.snapshots.length,
    };
  }),
  setCurrentSnapshotIndex: (index) => set({ currentSnapshotIndex: index }),
  clearSnapshots: () => {
    saveToStorage(StorageKeys.CONTEXT_SNAPSHOTS, []);
    set({ snapshots: [], currentSnapshotIndex: -1 });
  },
}));
