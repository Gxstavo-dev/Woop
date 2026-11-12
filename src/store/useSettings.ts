import { create } from "zustand";
import type { Settings } from "../db/types";
import { getAllSettings, setSetting } from "../db";

interface SettingsState {
  settings: Settings | null;
  status: "idle" | "loading" | "ready" | "error";
  init: () => Promise<void>;
  refresh: () => Promise<void>;
  update: <K extends keyof Settings>(key: K, value: Settings[K]) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: null,
  status: "idle",

  init: async () => {
    if (get().status !== "idle") return;
    set({ status: "loading" });
    try {
      set({ settings: await getAllSettings(), status: "ready" });
    } catch {
      set({ status: "error" });
    }
  },

  refresh: async () => {
    set({ settings: await getAllSettings() });
  },

  update: async (key, value) => {
    await setSetting(key, value);
    set((s) =>
      s.settings ? { settings: { ...s.settings, [key]: value } } : {},
    );
  },
}));
