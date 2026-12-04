// Wrapper del comando Rust `fetch_url`: descarga la página remota con
// límites anti-SSRF (ver src-tauri/src/fetch.rs) y extrae datos de oferta.

import { invoke } from "@tauri-apps/api/core";
import { extractOffer, type ImportedOffer } from "../importers";

interface FetchResult {
  html: string;
  final_url: string;
  status: number;
  truncated: boolean;
}

export interface LinkImportResult {
  offer: ImportedOffer;
  finalUrl: string;
  truncated: boolean;
}

/** Descarga `url` y extrae los datos de la oferta. Lanza Error con mensaje legible. */
export async function importFromLink(url: string): Promise<LinkImportResult> {
  const res = await invoke<FetchResult>("fetch_url", { url });
  const offer = extractOffer(res.html, res.final_url || url);
  return { offer, finalUrl: res.final_url, truncated: res.truncated };
}
