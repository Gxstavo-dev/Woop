import { useEffect, useMemo } from "react";
import { useDrawerStore } from "./useDrawerStore";
import { usePlugins, shortcutBindings } from "../plugins";
import { useSettingsStore } from "./useSettings";

/** Acciones con atajo global por defecto (se pueden remapear por plugins). */
const DEFAULT_BINDINGS: Record<string, string> = {
  search: "mod+k",
  create: "mod+n",
  settings: "mod+,",
};

const KEY_ALIASES: Record<string, string> = {
  space: " ",
  esc: "escape",
  return: "enter",
  del: "delete",
  ins: "insert",
  pgup: "pageup",
  pgdn: "pagedown",
};

interface Combo {
  mod: boolean;
  alt: boolean;
  shift: boolean;
  key: string;
}

/** "mod+shift+k" → Combo. null si el formato es inválido. */
function parseCombo(raw: string): Combo | null {
  const parts = raw
    .toLowerCase()
    .split("+")
    .map((p) => p.trim())
    .filter(Boolean);
  const key = parts.pop();
  if (!key) return null;
  const combo: Combo = {
    mod: false,
    alt: false,
    shift: false,
    key: KEY_ALIASES[key] ?? key,
  };
  for (const p of parts) {
    if (["mod", "ctrl", "control", "cmd", "meta"].includes(p)) combo.mod = true;
    else if (p === "alt" || p === "option") combo.alt = true;
    else if (p === "shift") combo.shift = true;
    else return null;
  }
  return combo;
}

function normalizeKey(e: KeyboardEvent): string {
  const k = e.key.toLowerCase();
  return KEY_ALIASES[k] ?? k;
}

function matches(e: KeyboardEvent, c: Combo): boolean {
  const mod = e.ctrlKey || e.metaKey;
  return (
    c.mod === mod &&
    c.alt === e.altKey &&
    c.shift === e.shiftKey &&
    c.key === normalizeKey(e)
  );
}

export function useGlobalShortcuts() {
  const { view, openCreate, openSearch, openSettings, close } =
    useDrawerStore();
  const pluginEntries = usePlugins((s) => s.entries);
  const disabledPlugins = useSettingsStore((s) => s.settings?.disabledPlugins);

  const bindings = useMemo(() => {
    const overrides = shortcutBindings(pluginEntries, disabledPlugins);
    return { ...DEFAULT_BINDINGS, ...overrides };
  }, [pluginEntries, disabledPlugins]);

  useEffect(() => {
    const actions: Record<string, () => void> = {
      search: () => (view === "search" ? close() : openSearch()),
      create: () => (view === "create" ? close() : openCreate()),
      settings: () => (view === "settings" ? close() : openSettings()),
    };
    const combos = Object.entries(bindings)
      .map(([action, raw]) => {
        const combo = raw ? parseCombo(raw) : null;
        return combo && actions[action]
          ? { combo, run: actions[action] }
          : null;
      })
      .filter((x): x is { combo: Combo; run: () => void } => x !== null);

    const onKey = (e: KeyboardEvent) => {
      for (const { combo, run } of combos) {
        if (matches(e, combo)) {
          e.preventDefault();
          run();
          return;
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, openCreate, openSearch, openSettings, close, bindings]);
}
