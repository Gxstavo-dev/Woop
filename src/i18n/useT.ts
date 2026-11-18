import { useCallback, useEffect, useState } from "react";
import { useSettingsStore } from "../store/useSettings";
import { translations, type TranslationKey } from "./translations";

export type TFunction = (
  key: TranslationKey,
  vars?: Record<string, string | number>,
) => string;

export function useT(): TFunction {
  const locale = useSettingsStore((s) => s.settings?.locale);
  const lang = locale?.startsWith("en") ? "en" : "es";
  return (key, vars) => {
    let text = translations[lang][key] ?? key;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        text = text.split(`{${k}}`).join(String(v));
      }
    }
    return text;
  };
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
