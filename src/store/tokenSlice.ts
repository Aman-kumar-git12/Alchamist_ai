import { create } from 'zustand';
import { TokenUsageRecord } from '../types/protocol';
import { loadFromStorage, saveToStorage, StorageKeys } from '../lib/localStorage';

const INITIAL_TOKEN_BALANCE = 10000;

interface TokenState {
  balance: number;
  history: TokenUsageRecord[];
  hydrated: boolean;
  hydrate: () => void;
  consumeTokens: (amount: number, messageId: string, action: string) => boolean;
  addTokens: (amount: number) => void;
  clearHistory: () => void;
}

export const useTokenStore = create<TokenState>((set, get) => ({
  balance: INITIAL_TOKEN_BALANCE,
  history: [],
  hydrated: false,

  hydrate: () => {
    const balance = loadFromStorage<number>(StorageKeys.TOKEN_BALANCE, INITIAL_TOKEN_BALANCE);
    const history = loadFromStorage<TokenUsageRecord[]>(StorageKeys.TOKENS, []);
    set({ balance, history, hydrated: true });
  },

  consumeTokens: (amount, messageId, action) => {
    const state = get();
    if (state.balance < amount) return false;

    const record: TokenUsageRecord = {
      id: `tok-${Date.now()}`,
      messageId,
      tokensUsed: amount,
      timestamp: Date.now(),
      action,
    };

    const newBalance = state.balance - amount;
    const newHistory = [...state.history, record];

    saveToStorage(StorageKeys.TOKEN_BALANCE, newBalance);
    saveToStorage(StorageKeys.TOKENS, newHistory);
    set({ balance: newBalance, history: newHistory });
    return true;
  },

  addTokens: (amount) => {
    const newBalance = get().balance + amount;
    saveToStorage(StorageKeys.TOKEN_BALANCE, newBalance);
    set({ balance: newBalance });
  },

  clearHistory: () => {
    saveToStorage(StorageKeys.TOKEN_BALANCE, INITIAL_TOKEN_BALANCE);
    saveToStorage(StorageKeys.TOKENS, []);
    set({ balance: INITIAL_TOKEN_BALANCE, history: [] });
  },
}));
