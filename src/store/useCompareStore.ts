import { create } from "zustand";

const MAX_COMPARE = 4;

interface CompareState {
  selectedIds: string[];
  toggle: (id: string) => void;
  clear: () => void;
}

/** Selección para el comparador de ofertas (2–4). */
export const useCompareStore = create<CompareState>((set) => ({
  selectedIds: [],
  toggle: (id) =>
    set((s) => {
      if (s.selectedIds.includes(id)) {
        return { selectedIds: s.selectedIds.filter((x) => x !== id) };
      }
      if (s.selectedIds.length >= MAX_COMPARE) return s;
      return { selectedIds: [...s.selectedIds, id] };
    }),
  clear: () => set({ selectedIds: [] }),
}));
