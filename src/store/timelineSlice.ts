import { create } from 'zustand';
import { loadFromStorage, saveToStorage, StorageKeys } from '../lib/localStorage';

export interface TimelineEvent {
  id: string;
  type: string;
  timestamp: number;
  detail: string;
  isTokenGroup?: boolean;
  tokens?: string[];
}

interface TimelineState {
  events: TimelineEvent[];
  hydrated: boolean;
  hydrate: () => void;
  addEvent: (event: TimelineEvent) => void;
  addBatchedToken: (token: string) => void;
  clearEvents: () => void;
}

export const useTimelineStore = create<TimelineState>((set) => ({
  events: [],
  hydrated: false,

  hydrate: () => {
    const saved = loadFromStorage<TimelineEvent[]>(StorageKeys.TIMELINE_EVENTS, []);
    set({ events: saved, hydrated: true });
  },

  addEvent: (event) =>
    set((state) => {
      const next = [...state.events, event];
      saveToStorage(StorageKeys.TIMELINE_EVENTS, next);
      return { events: next };
    }),

  addBatchedToken: (token) =>
    set((state) => {
      const last = state.events[state.events.length - 1];
      if (last && last.type === 'TOKEN' && last.isTokenGroup) {
        const next = [...state.events];
        next[next.length - 1] = {
          ...last,
          tokens: [...(last.tokens || []), token],
        };
        saveToStorage(StorageKeys.TIMELINE_EVENTS, next);
        return { events: next };
      } else {
        const next = [
          ...state.events,
          {
            id: `tg-${Date.now()}`,
            type: 'TOKEN',
            timestamp: Date.now(),
            detail: '',
            isTokenGroup: true,
            tokens: [token],
          },
        ];
        saveToStorage(StorageKeys.TIMELINE_EVENTS, next);
        return { events: next };
      }
    }),

  clearEvents: () => {
    saveToStorage(StorageKeys.TIMELINE_EVENTS, []);
    set({ events: [] });
  },
}));
