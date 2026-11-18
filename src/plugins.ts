import { create } from "zustand";
import { appDataDir, join } from "@tauri-apps/api/path";
import { readDir, readTextFile } from "@tauri-apps/plugin-fs";

// Sistema de plugins: cada plugin es una carpeta dentro de
// <appData>/plugins/ con un manifest.json y archivos de datos.
//
//   manifest.json → { "id": "...", "name": "...", "version": "1.0.0",
//                     "type": "lang" | "theme", "locale"?: "fr",
//                     "file": "<archivo de datos>.json" }
//
// type "lang":  el archivo es { "nav.search": "...", ... } — claves
//               opcionales, las faltantes caen al idioma base (es/en).
// type "theme": el archivo es { "vars": { "--c-blue-600": "#..." },
//                 "dark": { "--c-blue-600": "#..." } } — overrides de las
//               variables CSS del tema; "dark" solo aplica en modo oscuro.

export interface LangPluginInfo {
  id: string;
  name: string;
  locale: string;
}

export interface ThemePlugin {
  id: string;
  name: string;
  vars: Record<string, string>;
  dark: Record<string, string>;
}

interface PluginState {
  /** locale (ej. "fr" o "fr-FR") → strings parciales o completos */
  packs: Record<string, Record<string, string>>;
  langPlugins: LangPluginInfo[];
  /** id de plugin → definición de tema */
  themes: Record<string, ThemePlugin>;
  load: () => Promise<void>;
}

function toStringMap(value: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!value || typeof value !== "object") return out;
  for (const [k, v] of Object.entries(value)) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readTextFile(path));
}

export const usePlugins = create<PluginState>((set) => ({
  packs: {},
  langPlugins: [],
  themes: {},

  load: async () => {
    try {
      const dir = await appDataDir();
      const pluginsDir = await join(dir, "plugins");
      const entries = await readDir(pluginsDir);
      const packs: Record<string, Record<string, string>> = {};
      const langPlugins: LangPluginInfo[] = [];
      const themes: Record<string, ThemePlugin> = {};

      for (const entry of entries) {
        if (!entry.isDirectory) continue;
        try {
          const base = await join(pluginsDir, entry.name);
          const manifest = (await readJson(
            await join(base, "manifest.json"),
          )) as Record<string, unknown> | null;
          if (!manifest || typeof manifest !== "object") continue;
          if (typeof manifest.file !== "string") continue;
          const id = typeof manifest.id === "string" ? manifest.id : entry.name;
          const name =
            typeof manifest.name === "string" ? manifest.name : id;

          if (manifest.type === "lang" && typeof manifest.locale === "string") {
            const strings = toStringMap(
              await readJson(await join(base, manifest.file)),
            );
            packs[manifest.locale] = {
              ...(packs[manifest.locale] ?? {}),
              ...strings,
            };
            langPlugins.push({ id, name, locale: manifest.locale });
          } else if (manifest.type === "theme") {
            const data = (await readJson(await join(base, manifest.file))) as {
              vars?: unknown;
              dark?: unknown;
            } | null;
            themes[id] = {
              id,
              name,
              vars: toStringMap(data?.vars),
              dark: toStringMap(data?.dark),
            };
          }
        } catch {
          // plugin inválido o ilegible: se omite
        }
      }
      set({ packs, langPlugins, themes });
    } catch {
      // sin carpeta plugins o sin permisos: no hay plugins
      set({ packs: {}, langPlugins: [], themes: {} });
    }
  },
}));

/** Resuelve el pack de idioma aplicable a un locale BCP-47 (exacto, luego prefijo). */
export function packForLocale(
  packs: Record<string, Record<string, string>>,
  locale: string | undefined,
): Record<string, string> | undefined {
  if (!locale) return undefined;
  return packs[locale] ?? packs[locale.split("-")[0]];
}
