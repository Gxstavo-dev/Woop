import { genericImporter } from "./generic";
import { indeedImporter } from "./indeed";
import { linkedinImporter } from "./linkedin";
import type { ImportedOffer, OfferImporter } from "./types";

export type { ImportedOffer } from "./types";
export { parseSalaryText } from "./layers";

const IMPORTERS: OfferImporter[] = [linkedinImporter, indeedImporter, genericImporter];

/**
 * Extrae datos de una oferta desde HTML. Elige el importador por dominio
 * y aplica las capas JSON-LD → OG → <title> de mejor esfuerzo.
 */
export function extractOffer(html: string, url: string): ImportedOffer {
  const importer = IMPORTERS.find((i) => i.matches(url)) ?? genericImporter;
  try {
    return importer.extract(html, url);
  } catch {
    return { url };
  }
}
