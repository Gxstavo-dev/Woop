export type TranslationPack = Record<string, string>;
export type TranslationPacks = Record<string, TranslationPack>;

function normalizeLocale(locale: string): string {
  return locale.trim().replace(/_/g, "-").toLowerCase();
}

/** Resuelve el pack de idioma aplicable a un locale BCP-47 (exacto, luego prefijo). */
export function packForLocale(
  packs: TranslationPacks,
  locale: string | undefined,
): TranslationPack | undefined {
  if (!locale) return undefined;
  const target = normalizeLocale(locale);
  if (!target) return undefined;

  const exact = Object.keys(packs).find(
    (key) => normalizeLocale(key) === target,
  );
  if (exact) return packs[exact];

  const language = target.split("-")[0];
  const prefix = Object.keys(packs).find(
    (key) => normalizeLocale(key).split("-")[0] === language,
  );
  return prefix ? packs[prefix] : undefined;
}

/**
 * Devuelve la traducción del pack activo. Los valores vacíos o en blanco
 * cuentan como ausentes y caen al idioma base, igual que una clave faltante.
 */
export function pickTranslation(
  pack: TranslationPack | undefined,
  base: TranslationPack,
  key: string,
): string {
  const value = pack?.[key];
  if (typeof value === "string" && value.trim()) return value;
  return base[key] ?? key;
}
