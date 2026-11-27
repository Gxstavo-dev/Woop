import { useMemo } from "react";
import type { PanelEntry } from "./types";
import { getPanel } from "./registry";
import { useSettingsStore } from "../store/useSettings";

export const DEFAULT_LAYOUT: PanelEntry[] = [
  { id: "chart", visible: true, props: {} },
  { id: "calendar", visible: true, props: {} },
  { id: "recents", visible: true, props: {} },
];

function cloneEntry(e: PanelEntry): PanelEntry {
  return { id: e.id, visible: e.visible, props: { ...e.props } };
}

function defaults(extraIds: string[] = []): PanelEntry[] {
  const out = DEFAULT_LAYOUT.map(cloneEntry);
  for (const id of extraIds) out.push({ id, visible: true, props: {} });
  return out;
}

/**
 * Parsea el JSON de layoutConfig de forma tolerante: ids desconocidos se
 * descartan, entradas inválidas se saltan, paneles faltantes se agregan
 * con defaults. Nunca lanza — un config corrupto devuelve defaults.
 */
export function parseLayoutConfig(
  json: string | undefined,
  extraIds: string[] = [],
): PanelEntry[] {
  const isKnown = (id: string) =>
    getPanel(id) !== undefined || extraIds.includes(id);
  if (!json?.trim()) return defaults(extraIds);
  try {
    const raw = JSON.parse(json) as unknown;
    if (!Array.isArray(raw)) return defaults(extraIds);
    const seen = new Set<string>();
    const out: PanelEntry[] = [];
    for (const item of raw) {
      if (!item || typeof item !== "object") continue;
      const o = item as Record<string, unknown>;
      const id = typeof o.id === "string" ? o.id : "";
      if (!id || seen.has(id) || !isKnown(id)) continue;
      seen.add(id);
      const props: Record<string, string> = {};
      if (o.props && typeof o.props === "object") {
        for (const [k, v] of Object.entries(o.props as Record<string, unknown>)) {
          if (typeof v === "string") props[k] = v;
        }
      }
      out.push({ id, visible: o.visible !== false, props });
    }
    for (const d of DEFAULT_LAYOUT) {
      if (!seen.has(d.id)) out.push(cloneEntry(d));
    }
    // widgets habilitados no listados en el config aparecen al final
    for (const id of extraIds) {
      if (!seen.has(id)) out.push({ id, visible: true, props: {} });
    }
    return out;
  } catch {
    return defaults(extraIds);
  }
}

/** Como parseLayoutConfig pero devuelve null si el JSON es inválido. */
export function tryParseLayoutConfig(
  json: string,
  extraIds: string[] = [],
): PanelEntry[] | null {
  try {
    JSON.parse(json);
  } catch {
    return null;
  }
  return parseLayoutConfig(json, extraIds);
}

export function serializeLayoutConfig(entries: PanelEntry[]): string {
  return JSON.stringify(entries, null, 2);
}

export function useLayoutPanels(extraIds: string[] = []): PanelEntry[] {
  const json = useSettingsStore((s) => s.settings?.layoutConfig);
  return useMemo(() => parseLayoutConfig(json, extraIds), [json, extraIds]);
}
