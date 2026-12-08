import { create } from "zustand";
import type {
  Opportunity,
  OpportunityInput,
  OpportunityStatus,
  OpportunityUpdate,
} from "../db/types";
import {
  activityByDay,
  countByType,
  createOpportunity,
  getAllSettings,
  listAllEvents,
  listOpportunities,
  listOpportunityTagLinks,
  duplicateOpportunity,
  listTags,
  purgeExpiredEvents,
  purgeExpiredTrash,
  removeOpportunity,
  restoreOpportunity,
  searchOpportunities,
  updateOpportunity,
  type ActivityDay,
} from "../db";
import type { EventOccurrence, TagWithCount } from "../db/types";
import {
  listFollowUps,
  parseFollowUpStatuses,
  type FollowUpCandidate,
} from "../db";
import { seedDevData, seedSameDayPair } from "../db/seed";

interface OpportunitiesState {
  opportunities: Opportunity[];
  events: EventOccurrence[];
  followUps: FollowUpCandidate[];
  counts: { job: number; freelance: number };
  activity: ActivityDay[];
  activityYear: number;
  activityMonth: number;
  /** opportunity_id → tag_ids, para filtros de etiquetas en lista/kanban. */
  oppTagIds: Record<string, string[]>;
  tags: TagWithCount[];
  status: "idle" | "loading" | "ready" | "error";
  init: () => Promise<void>;
  refresh: () => Promise<void>;
  refreshFollowUps: () => Promise<void>;
  loadActivity: (year: number, month: number) => Promise<void>;
  search: (text: string) => Promise<Opportunity[]>;
  create: (input: OpportunityInput) => Promise<string>;
  update: (input: OpportunityUpdate) => Promise<void>;
  /** Cambio de estado optimista: aplica en local, persiste y revierte si falla. */
  setStatus: (id: string, status: OpportunityStatus) => Promise<void>;
  remove: (id: string) => Promise<void>;
  /** Restaura una oferta desde la papelera. */
  restore: (id: string) => Promise<void>;
  /** Duplica una oferta; devuelve el id de la copia. `copySuffix` es el sufijo traducido. */
  duplicate: (id: string, copySuffix: string) => Promise<string>;
}

async function reload(
  set: (p: Partial<OpportunitiesState>) => void,
  get: () => OpportunitiesState,
) {
  const now = new Date();
  const storedYear = get().activityYear;
  const storedMonth = get().activityMonth;
  const year = storedYear >= 0 ? storedYear : now.getFullYear();
  const month = storedMonth >= 0 ? storedMonth : now.getMonth();
  const [opportunities, counts, events, activity, tagLinks, tags, followUps] =
    await Promise.all([
      listOpportunities(),
      countByType(),
      listAllEvents(),
      activityByDay(year, month),
      listOpportunityTagLinks(),
      listTags(),
      loadFollowUps(),
    ]);
  const oppTagIds: Record<string, string[]> = {};
  for (const l of tagLinks) {
    (oppTagIds[l.opportunity_id] ??= []).push(l.tag_id);
  }
  set({ opportunities, counts, events, activity, oppTagIds, tags, followUps });
}

async function loadFollowUps(): Promise<FollowUpCandidate[]> {
  const s = await getAllSettings();
  if (s.followUpEnabled === false) return [];
  return listFollowUps(
    parseFollowUpStatuses(s.followUpStatuses),
    parseInt(s.followUpDays, 10) || 7,
  );
}

export const useOpportunitiesStore = create<OpportunitiesState>((set, get) => ({
  opportunities: [],
  events: [],
  followUps: [],
  counts: { job: 0, freelance: 0 },
  activity: [],
  activityYear: -1,
  activityMonth: -1,
  oppTagIds: {},
  tags: [],
  status: "idle",

  init: async () => {
    if (get().status === "loading" || get().status === "ready") return;
    set({ status: "loading" });
    try {
      if (import.meta.env.DEV) {
        await seedDevData();
        await seedSameDayPair();
      }
      const settings = await getAllSettings();
      const trashDays = parseInt(settings.trashDays, 10) || 30;
      await purgeExpiredTrash(trashDays);
      await purgeExpiredEvents(trashDays);
      await reload(set, get);
      set({ status: "ready" });
    } catch (e) {
      console.error("useOpportunitiesStore.init failed:", e);
      set({ status: "error" });
    }
  },

  refresh: () => reload(set, get),

  refreshFollowUps: async () => {
    set({ followUps: await loadFollowUps() });
  },

  loadActivity: async (year, month) => {
    set({ activityYear: year, activityMonth: month });
    set({ activity: await activityByDay(year, month) });
  },

  search: (text) => searchOpportunities(text),

  create: async (input) => {
    const id = await createOpportunity(input);
    await reload(set, get);
    return id;
  },

  update: async (input) => {
    await updateOpportunity(input);
    await reload(set, get);
  },

  setStatus: async (id, status) => {
    const prev = get().opportunities;
    const ts = new Date().toISOString();
    set({
      opportunities: prev.map((o) =>
        o.id === id ? { ...o, status, status_changed_at: ts } : o,
      ),
    });
    try {
      await updateOpportunity({ id, status });
      await reload(set, get);
    } catch (e) {
      set({ opportunities: prev });
      console.error("setStatus failed:", e);
      throw e;
    }
  },

  remove: async (id) => {
    await removeOpportunity(id);
    await reload(set, get);
  },

  restore: async (id) => {
    await restoreOpportunity(id);
    await reload(set, get);
  },

  duplicate: async (id, copySuffix) => {
    const newId = await duplicateOpportunity(id, copySuffix);
    await reload(set, get);
    return newId;
  },
}));
