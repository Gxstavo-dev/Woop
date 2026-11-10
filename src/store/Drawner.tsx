import { create } from "zustand";

interface DrawnerValues {
  label: string;
  isOpen: boolean;
  setLabel: (l: string) => void;
  toggle: (t: boolean) => void;
}

export const useDrawner = create<DrawnerValues>((set) => ({
  label: "",
  isOpen: false,
  setLabel: (l) => set({ label: l }),
  toggle: (t) => set({ isOpen: t }),
}));
