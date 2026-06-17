import { create } from 'zustand';

interface WebSocketState {
  connected: boolean;
  setConnected: (val: boolean) => void;
}

export const useWebSocketStore = create<WebSocketState>((set) => ({
  connected: false,
  setConnected: (val) => set({ connected: val }),
}));
