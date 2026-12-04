import { extractJsonLd, extractOpenGraph, extractTitle, mergeLayers } from "./layers";
import type { OfferImporter } from "./types";

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/** LinkedIn: JSON-LD/OG; el empleador suele venir en og:description. */
export const linkedinImporter: OfferImporter = {
  matches: (url) => {
    const h = hostOf(url);
    return h === "linkedin.com" || h.endsWith(".linkedin.com");
  },
  extract(html, url) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const merged = mergeLayers(extractTitle(doc), extractOpenGraph(doc), extractJsonLd(doc));
    // og:description suele ser "Empresa · Ubicación · Tipo": primer segmento = empresa.
    if (!merged.company) {
      const desc = merged.description ?? "";
      const first = desc.split(/[·|]/)[0]?.trim();
      if (first && first.length < 60 && !/^(full|part|remote|presencial)/i.test(first)) {
        merged.company = first;
        merged.description = desc.split(/[·|]/).slice(1).join("·").trim() || undefined;
      }
    }
    return { ...merged, url };
  },
};
