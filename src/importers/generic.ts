import { extractJsonLd, extractOpenGraph, extractTitle, mergeLayers } from "./layers";
import type { OfferImporter } from "./types";

/** Importador genérico: capas JSON-LD → Open Graph → <title>. */
export const genericImporter: OfferImporter = {
  matches: () => true,
  extract(html, url) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    // Capas en orden de prioridad; los campos ya rellenos no se sobrescriben.
    return { ...mergeLayers(extractTitle(doc), extractOpenGraph(doc), extractJsonLd(doc)), url };
  },
};
