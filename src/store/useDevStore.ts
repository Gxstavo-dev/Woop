import { create } from "zustand";

interface DevState {
  devMode: boolean;
  toggle: () => void;
}

export const useDevStore = create<DevState>((set) => ({
  devMode: false,
  toggle: () => set((s) => ({ devMode: !s.devMode })),
}));
