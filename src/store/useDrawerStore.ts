import { create } from "zustand";

export type DrawerView =
  | "none"
  | "create"
  | "detail"
  | "search"
  | "settings"
  | "list"
  | "board"
  | "stats"
  | "compare"
  | "payments"
  | "store"
  | "trash";

/** Datos iniciales para el formulario "Nueva oferta" (deep links, etc.). */
export interface CreatePrefill {
  company_name?: string;
  source_url?: string;
  location?: string;
}

interface DrawerState {
  view: DrawerView;
  selectedOpportunityId: string | null;
  createPrefill: CreatePrefill | null;
  openCreate: (opportunityId?: string, prefill?: CreatePrefill) => void;
  openDetail: (opportunityId: string) => void;
  openSearch: () => void;
  openSettings: () => void;
  openList: () => void;
  openBoard: () => void;
  openStats: () => void;
  openCompare: () => void;
  openPayments: () => void;
  openStore: () => void;
  openTrash: () => void;
  close: () => void;
}

export const useDrawerStore = create<DrawerState>((set) => ({
  view: "none",
  selectedOpportunityId: null,
  createPrefill: null,
  openCreate: (opportunityId, prefill) =>
    set({
      view: "create",
      selectedOpportunityId: opportunityId ?? null,
      createPrefill: prefill ?? null,
    }),
  openDetail: (opportunityId) =>
    set({ view: "detail", selectedOpportunityId: opportunityId, createPrefill: null }),
  openSearch: () => set({ view: "search", selectedOpportunityId: null, createPrefill: null }),
  openSettings: () => set({ view: "settings", selectedOpportunityId: null, createPrefill: null }),
  openList: () => set({ view: "list", selectedOpportunityId: null, createPrefill: null }),
  openBoard: () => set({ view: "board", selectedOpportunityId: null, createPrefill: null }),
  openStats: () => set({ view: "stats", selectedOpportunityId: null, createPrefill: null }),
  openCompare: () => set({ view: "compare", selectedOpportunityId: null, createPrefill: null }),
  openPayments: () => set({ view: "payments", selectedOpportunityId: null, createPrefill: null }),
  openStore: () => set({ view: "store", selectedOpportunityId: null, createPrefill: null }),
  openTrash: () => set({ view: "trash", selectedOpportunityId: null, createPrefill: null }),
  close: () => set({ view: "none", selectedOpportunityId: null, createPrefill: null }),
}));
