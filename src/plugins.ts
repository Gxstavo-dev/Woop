import { create } from "zustand";
import { appDataDir, join } from "@tauri-apps/api/path";
import { invoke } from "@tauri-apps/api/core";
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

interface PluginBase {
  id: string;
  name: string;
  version?: string;
  /** nombre de la carpeta dentro de plugins/ (para borrar) */
  folder: string;
}

export type LangPluginEntry = PluginBase & {
  kind: "lang";
  locale: string;
  strings: Record<string, string>;
};

export type ThemePluginEntry = PluginBase & {
  kind: "theme";
  vars: Record<string, string>;
  dark: Record<string, string>;
};

export type PluginEntry = LangPluginEntry | ThemePluginEntry;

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
  entries: PluginEntry[];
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

/** Ruta de la carpeta de plugins dentro del directorio de datos de la app. */
export async function pluginsDirPath(): Promise<string> {
  return join(await appDataDir(), "plugins");
}

/**
 * Instala un plugin copiando una carpeta elegida por el usuario a
 * <appData>/plugins/<id>. La copia la hace el comando Rust
 * `install_plugin_dir` para no depender del scope del plugin fs.
 * Devuelve el id instalado; lanza error si el manifest es inválido.
 */
export async function installPlugin(srcDir: string): Promise<string> {
  return invoke<string>("install_plugin_dir", { src: srcDir });
}

export const usePlugins = create<PluginState>((set) => ({
  entries: [],

  load: async () => {
    try {
      const dir = await appDataDir();
      const pluginsDir = await join(dir, "plugins");
      const entries = await readDir(pluginsDir);
      const plugins: PluginEntry[] = [];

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
          const version =
            typeof manifest.version === "string" ? manifest.version : undefined;
          const folder = entry.name;

          if (manifest.type === "lang" && typeof manifest.locale === "string") {
            plugins.push({
              kind: "lang",
              id,
              name,
              version,
              folder,
              locale: manifest.locale,
              strings: toStringMap(
                await readJson(await join(base, manifest.file)),
              ),
            });
          } else if (manifest.type === "theme") {
            const data = (await readJson(await join(base, manifest.file))) as {
              vars?: unknown;
              dark?: unknown;
            } | null;
            plugins.push({
              kind: "theme",
              id,
              name,
              version,
              folder,
              vars: toStringMap(data?.vars),
              dark: toStringMap(data?.dark),
            });
          }
        } catch {
          // plugin inválido o ilegible: se omite
        }
      }
      set({ entries: plugins });
    } catch {
      // sin carpeta plugins o sin permisos: no hay plugins
      set({ entries: [] });
    }
  },
}));

/** CSV de ids deshabilitados (settings.disabledPlugins). */
export function parseDisabled(csv: string | undefined): Set<string> {
  return new Set((csv ?? "").split(",").filter(Boolean));
}

/** locale → strings mergeadas de los lang plugins habilitados. */
export function effectivePacks(
  entries: PluginEntry[],
  disabledCsv: string | undefined,
): Record<string, Record<string, string>> {
  const disabled = parseDisabled(disabledCsv);
  const packs: Record<string, Record<string, string>> = {};
  for (const e of entries) {
    if (e.kind !== "lang" || disabled.has(e.id)) continue;
    packs[e.locale] = { ...(packs[e.locale] ?? {}), ...e.strings };
  }
  return packs;
}

/** id → tema, solo plugins habilitados. */
export function themeMap(
  entries: PluginEntry[],
  disabledCsv: string | undefined,
): Record<string, ThemePlugin> {
  const disabled = parseDisabled(disabledCsv);
  const themes: Record<string, ThemePlugin> = {};
  for (const e of entries) {
    if (e.kind !== "theme" || disabled.has(e.id)) continue;
    themes[e.id] = { id: e.id, name: e.name, vars: e.vars, dark: e.dark };
  }
  return themes;
}

/** lang plugins habilitados, para el select de idioma. */
export function langPluginList(
  entries: PluginEntry[],
  disabledCsv: string | undefined,
): LangPluginInfo[] {
  const disabled = parseDisabled(disabledCsv);
  return entries
    .filter((e): e is LangPluginEntry => e.kind === "lang" && !disabled.has(e.id))
    .map((e) => ({ id: e.id, name: e.name, locale: e.locale }));
}

/** Resuelve el pack de idioma aplicable a un locale BCP-47 (exacto, luego prefijo). */
export function packForLocale(
  packs: Record<string, Record<string, string>>,
  locale: string | undefined,
): Record<string, string> | undefined {
  if (!locale) return undefined;
  return packs[locale] ?? packs[locale.split("-")[0]];
}
