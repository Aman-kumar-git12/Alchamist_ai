const STORAGE_PREFIX = 'alchamist_';

export const StorageKeys = {
  MESSAGES: `${STORAGE_PREFIX}messages`,
  TOKENS: `${STORAGE_PREFIX}tokens`,
  TOKEN_BALANCE: `${STORAGE_PREFIX}token_balance`,
  PROCESSING_HISTORY: `${STORAGE_PREFIX}processing_history`,
  TIMELINE_EVENTS: `${STORAGE_PREFIX}timeline_events`,
  CONTEXT_SNAPSHOTS: `${STORAGE_PREFIX}context_snapshots`,
} as const;

export function loadFromStorage<T>(key: string, fallback: T): T {
  // Always return fallback to ensure state does not persist on reload
  return fallback;
}

export function saveToStorage<T>(key: string, data: T): void {
  // No-op to ensure everything vanishes on page refresh/reload
}

export function clearStorage(): void {
  if (typeof window === 'undefined') return;
  Object.values(StorageKeys).forEach((key) => {
    localStorage.removeItem(key);
  });
}
