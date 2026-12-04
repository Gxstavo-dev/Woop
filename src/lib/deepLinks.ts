// Deep links `woop://` — pensados para una futura extensión de navegador.
// Formato: woop://new?url=<link>&title=<puesto>&company=<empresa>
// Todos los parámetros son entrada no confiable: se validan y sanean aquí.

import { getCurrent, onOpenUrl } from "@tauri-apps/plugin-deep-link";
import { useDrawerStore, type CreatePrefill } from "../store/useDrawerStore";

const MAX_LEN = 300;

function clean(v: string | null): string {
  return (v ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ") // caracteres de control
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_LEN);
}

function safeHttpUrl(v: string | null): string | undefined {
  const s = clean(v);
  if (!s) return undefined;
  try {
    const u = new URL(s);
    if (u.protocol !== "http:" && u.protocol !== "https:") return undefined;
    return u.toString();
  } catch {
    return undefined;
  }
}

/** Parsea una URL woop:// y devuelve el prefill, o null si no aplica. */
export function parseDeepLink(raw: string): CreatePrefill | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "woop:") return null;
  // woop://new → host "new"; woop:///new → pathname "/new"
  const action = url.hostname === "new" ? "new" : url.pathname.replace(/^\//, "");
  if (action !== "new") return null;

  const q = url.searchParams;
  const prefill: CreatePrefill = {};
  const link = safeHttpUrl(q.get("url"));
  if (link) prefill.source_url = link;
  const company = clean(q.get("company"));
  const title = clean(q.get("title"));
  // company_name es el titular visible: empresa preferida, título como fallback.
  const name = company || title;
  if (name) prefill.company_name = name;
  const location = clean(q.get("location"));
  if (location) prefill.location = location;
  if (!prefill.source_url && !prefill.company_name) return null;
  return prefill;
}

/** Registra el listener de deep links (arranque en frío + app ya abierta). */
export function initDeepLinks(): void {
  void onOpenUrl((urls) => {
    for (const u of urls) {
      const prefill = parseDeepLink(u);
      if (prefill) useDrawerStore.getState().openCreate(undefined, prefill);
    }
  });
  // Deep link que arrancó la app (Linux/Windows lo entregan al abrir).
  void getCurrent()
    .then((urls) => {
      for (const u of urls ?? []) {
        const prefill = parseDeepLink(u);
        if (prefill) useDrawerStore.getState().openCreate(undefined, prefill);
      }
    })
    .catch(() => {});
}
