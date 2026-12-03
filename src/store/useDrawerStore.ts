import { create } from "zustand";

export type DrawerView =
  | "none"
  | "create"
  | "detail"
  | "search"
  | "settings"
  | "list"
  | "board";

interface DrawerState {
  view: DrawerView;
  selectedOpportunityId: string | null;
  openCreate: (opportunityId?: string) => void;
  openDetail: (opportunityId: string) => void;
  openSearch: () => void;
  openSettings: () => void;
  openList: () => void;
  openBoard: () => void;
  close: () => void;
}

export const useDrawerStore = create<DrawerState>((set) => ({
  view: "none",
  selectedOpportunityId: null,
  openCreate: (opportunityId) =>
    set({ view: "create", selectedOpportunityId: opportunityId ?? null }),
  openDetail: (opportunityId) =>
    set({ view: "detail", selectedOpportunityId: opportunityId }),
  openSearch: () => set({ view: "search", selectedOpportunityId: null }),
  openSettings: () => set({ view: "settings", selectedOpportunityId: null }),
  openList: () => set({ view: "list", selectedOpportunityId: null }),
  openBoard: () => set({ view: "board", selectedOpportunityId: null }),
  close: () => set({ view: "none", selectedOpportunityId: null }),
}));
