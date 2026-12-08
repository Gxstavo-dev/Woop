import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { create } from "zustand";

export interface AvailableUpdate {
  version: string;
  body: string | null;
  date: string | null;
}

interface UpdateState {
  /** Update esperando decisión del usuario; null = sin aviso. */
  available: AvailableUpdate | null;
  /** Objeto Update de tauri para descargar/instalar. */
  update: Update | null;
  /** true mientras descarga/instala. */
  installing: boolean;
  /** Comprueba una vez al iniciar; silencioso si está desactivado o no hay red. */
  checkOnStart: () => Promise<void>;
  /** Descarga, instala y reinicia. */
  installAndRelaunch: () => Promise<void>;
  dismiss: () => void;
}

export const useUpdateStore = create<UpdateState>((set, get) => ({
  available: null,
  update: null,
  installing: false,

  checkOnStart: async () => {
    try {
      const update = await check();
      if (!update) return;
      set({
        update,
        available: {
          version: update.version,
          body: update.body ?? null,
          date: update.date ?? null,
        },
      });
    } catch {
      // Sin red, endpoint caído o artefactos no publicados: ignorar en silencio.
    }
  },

  installAndRelaunch: async () => {
    const update = get().update;
    if (!update || get().installing) return;
    set({ installing: true });
    try {
      await update.downloadAndInstall();
      await relaunch();
    } catch (e) {
      console.error("update install failed:", e);
      set({ installing: false });
    }
  },

  dismiss: () => set({ available: null, update: null }),
}));
