import { extractJsonLd, extractOpenGraph, extractTitle, mergeLayers } from "./layers";
import type { OfferImporter } from "./types";

const HOSTS = ["indeed.com", "indeed.es", "indeed.co", "indeed.fr", "indeed.de", "indeed.it"];

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/** Indeed: intenta JSON-LD/OG y añade el sitio como empresa si falta. */
export const indeedImporter: OfferImporter = {
  matches: (url) => {
    const h = hostOf(url);
    return HOSTS.some((d) => h === d || h.endsWith(`.${d}`));
  },
  extract(html, url) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const merged = mergeLayers(extractTitle(doc), extractOpenGraph(doc), extractJsonLd(doc));
    if (!merged.company) merged.company = "Indeed";
    return { ...merged, url };
  },
};
