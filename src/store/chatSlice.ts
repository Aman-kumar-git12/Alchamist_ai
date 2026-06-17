import { create } from 'zustand';
import { ChatMessage } from '../types/protocol';
import { loadFromStorage, saveToStorage, StorageKeys } from '../lib/localStorage';

interface ChatState {
  messages: ChatMessage[];
  hydrated: boolean;
  hydrate: () => void;
  addMessage: (message: ChatMessage) => void;
  setMessageStatus: (id: string, status: ChatMessage['status']) => void;
  setMessageResult: (id: string, result: string) => void;
  revealResult: (id: string) => void;
  appendToken: (messageId: string, token: string) => void;
  setMessageError: (id: string, error: string) => void;
  setToolCall: (messageId: string, toolCall: NonNullable<ChatMessage['toolCall']>) => void;
  setContextSnapshot: (messages: ChatMessage[]) => void;
  clearMessages: () => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  messages: [],
  hydrated: false,

  hydrate: () => {
    const saved = loadFromStorage<ChatMessage[]>(StorageKeys.MESSAGES, []);
    // Reset any stuck "processing" messages back to "stored" on reload
    const cleaned = saved.map((m) =>
      m.status === 'processing' ? { ...m, status: 'stored' as const } : m
    );
    saveToStorage(StorageKeys.MESSAGES, cleaned);
    set({ messages: cleaned, hydrated: true });
  },

  addMessage: (message) => {
    const next = [...get().messages, message];
    saveToStorage(StorageKeys.MESSAGES, next);
    set({ messages: next });
  },

  setMessageStatus: (id, status) => {
    const next = get().messages.map((m) => (m.id === id ? { ...m, status } : m));
    saveToStorage(StorageKeys.MESSAGES, next);
    set({ messages: next });
  },

  setMessageResult: (id, result) => {
    const next = get().messages.map((m) =>
      m.id === id ? { ...m, result, status: 'completed' as const, resultHidden: true } : m
    );
    saveToStorage(StorageKeys.MESSAGES, next);
    set({ messages: next });
  },

  revealResult: (id) => {
    const msg = get().messages.find((m) => m.id === id);
    if (!msg || !msg.result) return;

    // Create a new assistant message with the result content
    const assistantMsg: ChatMessage = {
      id: `result-${id}-${Date.now()}`,
      role: 'assistant',
      content: msg.result,
      timestamp: Date.now(),
      status: 'completed',
      resultHidden: false,
    };

    const next = [
      ...get().messages.map((m) => (m.id === id ? { ...m, resultHidden: false } : m)),
      assistantMsg,
    ];
    saveToStorage(StorageKeys.MESSAGES, next);
    set({ messages: next });
  },

  appendToken: (messageId, token) => {
    // Append token to the message's result field (hidden) instead of direct bubble content
    // so it stores it locally but doesn't show in chat until clicked.
    // Also, we can keep the user message status as completed but resultHidden: true when stream ends.
    // Let's find the message. If it's a user message, we append to its result.
    const userMsg = get().messages.find((m) => m.id === messageId);
    if (userMsg) {
      const next = get().messages.map((m) =>
        m.id === messageId
          ? {
              ...m,
              result: (m.result || '') + token,
              status: 'processing' as const,
              resultHidden: true,
            }
          : m
      );
      saveToStorage(StorageKeys.MESSAGES, next);
      set({ messages: next });
    }
  },

  setToolCall: (messageId, toolCall) => {
    const next = get().messages.map((m) =>
      m.id === messageId ? { ...m, toolCall, status: 'processing' as const } : m
    );
    saveToStorage(StorageKeys.MESSAGES, next);
    set({ messages: next });
  },

  setContextSnapshot: (messages) => {
    const merged = new Map<string, ChatMessage>();
    for (const message of get().messages) {
      merged.set(message.id, message);
    }
    for (const message of messages) {
      merged.set(message.id, message);
    }

    const next = Array.from(merged.values()).sort(
      (a, b) => a.timestamp - b.timestamp || a.id.localeCompare(b.id)
    );

    saveToStorage(StorageKeys.MESSAGES, next);
    set({ messages: next });
  },

  setMessageError: (id, error) => {
    const next = get().messages.map((m) =>
      m.id === id ? { ...m, status: 'error' as const, errorMessage: error } : m
    );
    saveToStorage(StorageKeys.MESSAGES, next);
    set({ messages: next });
  },

  clearMessages: () => {
    saveToStorage(StorageKeys.MESSAGES, []);
    set({ messages: [] });
  },
}));
