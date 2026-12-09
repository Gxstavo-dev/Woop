import { useCallback, useEffect, useMemo, useState } from "react";
import { useSettingsStore } from "../store/useSettings";
import { translations, type TranslationKey } from "./translations";
import { effectivePacks, usePlugins } from "../plugins";
import { packForLocale, pickTranslation } from "./resolve";

export type TFunction = (
  key: TranslationKey,
  vars?: Record<string, string | number>,
) => string;

function baseLang(locale: string | undefined): "es" | "en" {
  if (!locale) return "es";
  return locale.startsWith("es") ? "es" : "en";
}

/**
 * Traducción imperativa (fuera de React): usable desde stores y atajos.
 * Misma lógica que useT — pack de idioma activo > base es/en > clave.
 */
export function translate(
  key: TranslationKey,
  vars?: Record<string, string | number>,
): string {
  const locale = useSettingsStore.getState().settings?.locale;
  const disabledPlugins = useSettingsStore.getState().settings?.disabledPlugins;
  const entries = usePlugins.getState().entries;
  const packs = effectivePacks(entries, disabledPlugins);
  const base = baseLang(locale);
  const pack = packForLocale(packs, locale);
  let text = pickTranslation(pack, translations[base], key);
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.split(`{${k}}`).join(String(v));
    }
  }
  return text;
}

export function useT(): TFunction {
  const locale = useSettingsStore((s) => s.settings?.locale);
  const disabledPlugins = useSettingsStore((s) => s.settings?.disabledPlugins);
  const entries = usePlugins((s) => s.entries);
  const packs = useMemo(
    () => effectivePacks(entries, disabledPlugins),
    [entries, disabledPlugins],
  );
  const base = baseLang(locale);
  const pack = packForLocale(packs, locale);
  return useCallback(
    (key, vars) => {
      let text = pickTranslation(pack, translations[base], key);
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          text = text.split(`{${k}}`).join(String(v));
        }
      }
      return text;
    },
    [pack, base],
  );
}

export function useLocale(): string {
  return useSettingsStore((s) => s.settings?.locale) || "es-MX";
}

// Devuelve el valor computado de una variable CSS del tema (ej. "--c-neutral-900").
// Se re-renderiza cuando cambia la clase .dark en <html>.
export function useCssVar(): (name: string) => string {
  const [, bump] = useState(0);
  useEffect(() => {
    const obs = new MutationObserver(() => bump((n) => n + 1));
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => obs.disconnect();
  }, []);
  return useCallback((name: string) => {
    const v = getComputedStyle(document.documentElement)
      .getPropertyValue(name)
      .trim();
    return v || name;
  }, []);
}
