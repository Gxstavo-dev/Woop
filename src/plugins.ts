import { create } from "zustand";
import { appDataDir, join } from "@tauri-apps/api/path";
import { invoke } from "@tauri-apps/api/core";
import { readDir, readTextFile } from "@tauri-apps/plugin-fs";

// Sistema de plugins: cada plugin es una carpeta dentro de
// <appData>/plugins/ con un manifest.json y archivos de datos.
//
//   manifest.json → { "id": "...", "name": "...", "version": "1.0.0",
//                     "type": "lang" | "theme" | "css" | "snippets" |
//                              "shortcut" | "font" | "template" | "widget" |
//                              "dev" | "shell",
//                     "locale"?: "fr", "file": "<archivo de datos>" }
//
// type "lang":  el archivo es { "nav.search": "...", ... } — claves
//               opcionales, las faltantes caen al idioma base (es/en).
// type "theme": el archivo es { "vars": { "--c-blue-600": "#..." },
//                 "dark": { "--c-blue-600": "#..." } } — overrides de las
//               variables CSS del tema; "dark" solo aplica en modo oscuro.
// type "css":      CSS libre inyectado en un <style> (se aplica después
//                  de los themes, gana en empates de especificidad).
// type "snippets": { "requirements": ["..."], "benefits": ["..."] } —
//                  sugerencias para el formulario de nueva oferta.
// type "shortcut": { "search": "mod+k", "create": "mod+n",
//                    "settings": "mod+," } — remapea los atajos globales;
//                  "" desactiva la acción. "mod" = ctrl o cmd según SO.
// type "font":    { "sans": "Inter", "mono": "JetBrains Mono" } —
//                  familias del sistema; se inyectan como font-family.
// type "template": { "templates": [ { "name": "...", "type": "job",
//                  "company_name": "...", "benefits": [...],
//                  "requirements": [...] } ] } — plantillas que rellenan
//                  el formulario de nueva oferta.
// type "widget":   "file" es un widget.html completo; corre en un iframe
//                  sandbox="allow-scripts" y recibe datos por postMessage
//                  (ver WidgetHost). Aparece como panel "widget:<id>".
// type "dev":      no tiene "file"; su sola presencia (habilitado) muestra
//                  el icono de modo dev en el nav y habilita el editor.
// type "shell":    igual que widget (widget.html en iframe sandbox) pero
//                  reemplaza TODA la UI cuando settings.activeShell = su id.
//                  Misma API postMessage + acciones (ver WidgetHost).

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
  /** CSS extra del tema (radios, sombras, detalles) inyectado con el theme */
  css?: string;
};

export type CssPluginEntry = PluginBase & {
  kind: "css";
  css: string;
};

export type SnippetsPluginEntry = PluginBase & {
  kind: "snippets";
  requirements: string[];
  benefits: string[];
};

export type ShortcutPluginEntry = PluginBase & {
  kind: "shortcut";
  /** acción → combo, ej. { "search": "mod+k" } */
  shortcuts: Record<string, string>;
};

export type FontPluginEntry = PluginBase & {
  kind: "font";
  sans?: string;
  mono?: string;
};

export interface OfferTemplate {
  name: string;
  type?: string;
  company_name?: string;
  source_url?: string;
  location?: string;
  salary_amount?: string;
  salary_period?: string;
  benefits?: string[];
  requirements?: string[];
}

export type TemplatePluginEntry = PluginBase & {
  kind: "template";
  templates: OfferTemplate[];
};

export type WidgetPluginEntry = PluginBase & {
  kind: "widget";
  html: string;
};

export type DevPluginEntry = PluginBase & {
  kind: "dev";
};

export type ShellPluginEntry = PluginBase & {
  kind: "shell";
  html: string;
};

export type PluginEntry =
  | LangPluginEntry
  | ThemePluginEntry
  | CssPluginEntry
  | SnippetsPluginEntry
  | ShortcutPluginEntry
  | FontPluginEntry
  | TemplatePluginEntry
  | WidgetPluginEntry
  | DevPluginEntry
  | ShellPluginEntry;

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
  css?: string;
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

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string");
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
          // type "dev" no usa "file": solo su presencia habilita el modo dev
          if (typeof manifest.file !== "string" && manifest.type !== "dev")
            continue;
          const file = manifest.file as string; // "dev" no lo usa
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
                await readJson(await join(base, file)),
              ),
            });
          } else if (manifest.type === "theme") {
            const data = (await readJson(await join(base, file))) as {
              vars?: unknown;
              dark?: unknown;
              css?: unknown;
            } | null;
            plugins.push({
              kind: "theme",
              id,
              name,
              version,
              folder,
              vars: toStringMap(data?.vars),
              dark: toStringMap(data?.dark),
              css: typeof data?.css === "string" ? data.css : undefined,
            });
          } else if (manifest.type === "css") {
            plugins.push({
              kind: "css",
              id,
              name,
              version,
              folder,
              css: await readTextFile(await join(base, file)),
            });
          } else if (manifest.type === "snippets") {
            const data = (await readJson(await join(base, file))) as {
              requirements?: unknown;
              benefits?: unknown;
            } | null;
            plugins.push({
              kind: "snippets",
              id,
              name,
              version,
              folder,
              requirements: toStringArray(data?.requirements),
              benefits: toStringArray(data?.benefits),
            });
          } else if (manifest.type === "shortcut") {
            plugins.push({
              kind: "shortcut",
              id,
              name,
              version,
              folder,
              shortcuts: toStringMap(
                await readJson(await join(base, file)),
              ),
            });
          } else if (manifest.type === "font") {
            const data = (await readJson(await join(base, file))) as {
              sans?: unknown;
              mono?: unknown;
            } | null;
            plugins.push({
              kind: "font",
              id,
              name,
              version,
              folder,
              sans: typeof data?.sans === "string" ? data.sans : undefined,
              mono: typeof data?.mono === "string" ? data.mono : undefined,
            });
          } else if (manifest.type === "template") {
            const data = (await readJson(await join(base, file))) as {
              templates?: unknown;
            } | null;
            const templates: OfferTemplate[] = [];
            if (Array.isArray(data?.templates)) {
              for (const raw of data.templates) {
                if (!raw || typeof raw !== "object") continue;
                const tp = raw as Record<string, unknown>;
                if (typeof tp.name !== "string" || !tp.name.trim()) continue;
                templates.push({
                  name: tp.name,
                  type: typeof tp.type === "string" ? tp.type : undefined,
                  company_name:
                    typeof tp.company_name === "string"
                      ? tp.company_name
                      : undefined,
                  source_url:
                    typeof tp.source_url === "string" ? tp.source_url : undefined,
                  location:
                    typeof tp.location === "string" ? tp.location : undefined,
                  salary_amount:
                    typeof tp.salary_amount === "string" ||
                    typeof tp.salary_amount === "number"
                      ? String(tp.salary_amount)
                      : undefined,
                  salary_period:
                    typeof tp.salary_period === "string"
                      ? tp.salary_period
                      : undefined,
                  benefits: toStringArray(tp.benefits),
                  requirements: toStringArray(tp.requirements),
                });
              }
            }
            plugins.push({
              kind: "template",
              id,
              name,
              version,
              folder,
              templates,
            });
          } else if (manifest.type === "dev") {
            plugins.push({ kind: "dev", id, name, version, folder });
          } else if (manifest.type === "shell") {
            plugins.push({
              kind: "shell",
              id,
              name,
              version,
              folder,
              html: await readTextFile(await join(base, file)),
            });
          } else if (manifest.type === "widget") {
            plugins.push({
              kind: "widget",
              id,
              name,
              version,
              folder,
              html: await readTextFile(await join(base, file)),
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
    themes[e.id] = {
      id: e.id,
      name: e.name,
      vars: e.vars,
      dark: e.dark,
      css: e.css,
    };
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

/** CSS concatenado de los plugins css habilitados. */
export function effectiveCss(
  entries: PluginEntry[],
  disabledCsv: string | undefined,
): string {
  const disabled = parseDisabled(disabledCsv);
  return entries
    .filter((e): e is CssPluginEntry => e.kind === "css" && !disabled.has(e.id))
    .map((e) => e.css)
    .join("\n");
}

/** Sugerencias de requisitos/beneficios mergeadas de plugins habilitados. */
export function snippetSuggestions(
  entries: PluginEntry[],
  disabledCsv: string | undefined,
): { requirements: string[]; benefits: string[] } {
  const disabled = parseDisabled(disabledCsv);
  const requirements: string[] = [];
  const benefits: string[] = [];
  const seenReq = new Set<string>();
  const seenBen = new Set<string>();
  for (const e of entries) {
    if (e.kind !== "snippets" || disabled.has(e.id)) continue;
    for (const r of e.requirements) {
      const k = r.toLowerCase();
      if (!seenReq.has(k)) {
        seenReq.add(k);
        requirements.push(r);
      }
    }
    for (const b of e.benefits) {
      const k = b.toLowerCase();
      if (!seenBen.has(k)) {
        seenBen.add(k);
        benefits.push(b);
      }
    }
  }
  return { requirements, benefits };
}

/** acción → combo de atajo, mergeado de plugins shortcut habilitados. */
export function shortcutBindings(
  entries: PluginEntry[],
  disabledCsv: string | undefined,
): Record<string, string> {
  const disabled = parseDisabled(disabledCsv);
  const out: Record<string, string> = {};
  for (const e of entries) {
    if (e.kind !== "shortcut" || disabled.has(e.id)) continue;
    Object.assign(out, e.shortcuts);
  }
  return out;
}

/** CSS de fuentes generado por plugins font habilitados (merge: último gana). */
export function fontCss(
  entries: PluginEntry[],
  disabledCsv: string | undefined,
): string {
  const disabled = parseDisabled(disabledCsv);
  let sans: string | undefined;
  let mono: string | undefined;
  for (const e of entries) {
    if (e.kind !== "font" || disabled.has(e.id)) continue;
    if (e.sans) sans = e.sans;
    if (e.mono) mono = e.mono;
  }
  const parts: string[] = [];
  if (sans)
    parts.push(
      `body{font-family:${sans},system-ui,-apple-system,"Segoe UI",sans-serif;}`,
    );
  if (mono)
    parts.push(
      `:root{--font-mono:${mono},ui-monospace,SFMono-Regular,Menlo,monospace;}`,
    );
  return parts.join("\n");
}

/** Plantillas de oferta mergeadas de plugins template habilitados. */
export function offerTemplates(
  entries: PluginEntry[],
  disabledCsv: string | undefined,
): OfferTemplate[] {
  const disabled = parseDisabled(disabledCsv);
  const out: OfferTemplate[] = [];
  const seen = new Set<string>();
  for (const e of entries) {
    if (e.kind !== "template" || disabled.has(e.id)) continue;
    for (const tp of e.templates) {
      const key = tp.name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(tp);
      }
    }
  }
  return out;
}

/** Widgets habilitados (paneles "widget:<id>" en el layout). */
export function enabledWidgets(
  entries: PluginEntry[],
  disabledCsv: string | undefined,
): WidgetPluginEntry[] {
  const disabled = parseDisabled(disabledCsv);
  return entries.filter(
    (e): e is WidgetPluginEntry => e.kind === "widget" && !disabled.has(e.id),
  );
}

/** Shells habilitados (candidatos para settings.activeShell). */
export function enabledShells(
  entries: PluginEntry[],
  disabledCsv: string | undefined,
): ShellPluginEntry[] {
  const disabled = parseDisabled(disabledCsv);
  return entries.filter(
    (e): e is ShellPluginEntry => e.kind === "shell" && !disabled.has(e.id),
  );
}

/** ¿Hay un plugin "dev" habilitado? Habilita el icono de modo dev. */
export function devModeEnabled(
  entries: PluginEntry[],
  disabledCsv: string | undefined,
): boolean {
  const disabled = parseDisabled(disabledCsv);
  return entries.some((e) => e.kind === "dev" && !disabled.has(e.id));
}

/** Resuelve el pack de idioma aplicable a un locale BCP-47 (exacto, luego prefijo). */
export function packForLocale(
  packs: Record<string, Record<string, string>>,
  locale: string | undefined,
): Record<string, string> | undefined {
  if (!locale) return undefined;
  return packs[locale] ?? packs[locale.split("-")[0]];
}
