import { create } from "zustand";
import type { Opportunity, OpportunityInput, OpportunityUpdate } from "../db/types";
import {
  activityByDay,
  countByType,
  createOpportunity,
  listOpportunities,
  removeOpportunity,
  searchOpportunities,
  updateOpportunity,
  type ActivityDay,
} from "../db";
import { seedDevData } from "../db/seed";

interface OpportunitiesState {
  opportunities: Opportunity[];
  counts: { job: number; freelance: number };
  activity: ActivityDay[];
  status: "idle" | "loading" | "ready" | "error";
  init: () => Promise<void>;
  refresh: () => Promise<void>;
  loadActivity: (year: number, month: number) => Promise<void>;
  search: (text: string) => Promise<Opportunity[]>;
  create: (input: OpportunityInput) => Promise<string>;
  update: (input: OpportunityUpdate) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

async function reload(set: (p: Partial<OpportunitiesState>) => void) {
  const [opportunities, counts] = await Promise.all([
    listOpportunities(),
    countByType(),
  ]);
  set({ opportunities, counts });
}

export const useOpportunitiesStore = create<OpportunitiesState>((set, get) => ({
  opportunities: [],
  counts: { job: 0, freelance: 0 },
  activity: [],
  status: "idle",

  init: async () => {
    if (get().status === "loading" || get().status === "ready") return;
    set({ status: "loading" });
    try {
      if (import.meta.env.DEV) await seedDevData();
      await reload(set);
      set({ status: "ready" });
    } catch {
      set({ status: "error" });
    }
  },

  refresh: () => reload(set),

  loadActivity: async (year, month) => {
    set({ activity: await activityByDay(year, month) });
  },

  search: (text) => searchOpportunities(text),

  create: async (input) => {
    const id = await createOpportunity(input);
    await reload(set);
    return id;
  },

  update: async (input) => {
    await updateOpportunity(input);
    await reload(set);
  },

  remove: async (id) => {
    await removeOpportunity(id);
    await reload(set);
  },
}));
