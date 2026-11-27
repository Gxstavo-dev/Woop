import { create } from "zustand";

interface DevState {
  devMode: boolean;
  cssDraft: string | null;
  toggle: () => void;
  setCssDraft: (css: string | null) => void;
}

export const useDevStore = create<DevState>((set) => ({
  devMode: false,
  cssDraft: null,
  toggle: () => set((s) => ({ devMode: !s.devMode })),
  setCssDraft: (css) => set({ cssDraft: css }),
}));
