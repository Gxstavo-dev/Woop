import type { ImportedOffer } from "./types";
import type { SalaryPeriod } from "../db/types";

/** Quita etiquetas HTML y decodifica entidades básicas. */
export function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** Todos los bloques JSON-LD del documento, parseados de forma tolerante. */
export function jsonLdBlocks(doc: Document): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  doc.querySelectorAll('script[type="application/ld+json"]').forEach((el) => {
    const text = el.textContent?.trim();
    if (!text) return;
    try {
      const data = JSON.parse(text) as unknown;
      const items = Array.isArray(data) ? data : [data];
      for (const item of items) {
        if (item && typeof item === "object") {
          const obj = item as Record<string, unknown>;
          // @graph: aplanar un nivel
          if (Array.isArray(obj["@graph"])) {
            for (const g of obj["@graph"] as unknown[]) {
              if (g && typeof g === "object") out.push(g as Record<string, unknown>);
            }
          } else {
            out.push(obj);
          }
        }
      }
    } catch {
      // JSON-LD inválido: ignorar, seguimos con la siguiente capa
    }
  });
  return out;
}

function asString(v: unknown): string | undefined {
  if (typeof v === "string" && v.trim()) return v.trim();
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return asString(o.name) ?? asString(o["@value"]);
  }
  return undefined;
}

/** Fusiona capas ignorando claves undefined (capas de menor prioridad primero). */
export function mergeLayers(...layers: ImportedOffer[]): ImportedOffer {
  const out: ImportedOffer = {};
  for (const layer of layers) {
    for (const [k, v] of Object.entries(layer)) {
      if (v !== undefined && v !== null && v !== "") {
        (out as Record<string, unknown>)[k] = v;
      }
    }
  }
  return out;
}

/** Capa 1: JSON-LD JobPosting. */
export function extractJsonLd(doc: Document): ImportedOffer {
  const job = jsonLdBlocks(doc).find(
    (b) => b["@type"] === "JobPosting" || b["@type"] === "JobPosting " as unknown,
  );
  if (!job) return {};

  const r: ImportedOffer = {};
  r.title = asString(job.title);
  r.company = asString(job.hiringOrganization);
  r.description = job.description ? stripHtml(String(job.description)) : undefined;

  // Ubicación: jobLocation puede ser Place u Organization con address.
  const loc = job.jobLocation;
  const locs = Array.isArray(loc) ? loc : loc ? [loc] : [];
  for (const l of locs) {
    const address = (l as Record<string, unknown>)?.address;
    const a = (Array.isArray(address) ? address[0] : address) as
      | Record<string, unknown>
      | undefined;
    const parts = [
      asString(a?.addressLocality),
      asString(a?.addressRegion),
      asString(a?.addressCountry),
    ].filter(Boolean);
    if (parts.length) {
      r.location = parts.join(", ");
      break;
    }
    const direct = asString((l as Record<string, unknown>)?.name);
    if (direct) {
      r.location = direct;
      break;
    }
  }

  // Salario: baseSalary.value puede ser número u objeto QuantitativeValue.
  const bs = job.baseSalary as Record<string, unknown> | undefined;
  const val = bs?.value;
  const qv = (Array.isArray(val) ? val[0] : val) as Record<string, unknown> | undefined;
  const amount = typeof qv?.value === "number" ? qv.value : Number(qv?.value);
  if (Number.isFinite(amount) && amount > 0) {
    const unit = String(qv?.unitText ?? "").toUpperCase();
    const period = unitToPeriod(unit);
    // Normaliza a mensual cuando la unidad es anual.
    r.salary_period = period;
    r.salary_amount = unit === "YEAR" ? Math.round(amount / 12) : amount;
  }
  return r;
}

function unitToPeriod(unit: string): SalaryPeriod {
  if (unit.startsWith("HOUR")) return "hourly";
  if (unit.startsWith("DAY")) return "daily";
  if (unit.startsWith("WEEK")) return "weekly";
  if (unit.startsWith("BIWEEK") || unit.startsWith("2 WEEK")) return "biweekly";
  if (unit.startsWith("MONTH")) return "monthly";
  return "monthly";
}

function metaContent(doc: Document, selector: string): string | undefined {
  const el = doc.querySelector(selector);
  const c = el?.getAttribute("content")?.trim();
  return c || undefined;
}

/** Capa 2: Open Graph / meta tags. */
export function extractOpenGraph(doc: Document): ImportedOffer {
  const r: ImportedOffer = {};
  r.title =
    metaContent(doc, 'meta[property="og:title"]') ??
    metaContent(doc, 'meta[name="twitter:title"]') ??
    metaContent(doc, 'meta[name="title"]');
  r.company =
    metaContent(doc, 'meta[property="og:site_name"]') ??
    metaContent(doc, 'meta[name="application-name"]');
  r.description =
    metaContent(doc, 'meta[property="og:description"]') ??
    metaContent(doc, 'meta[name="description"]') ??
    metaContent(doc, 'meta[name="twitter:description"]');
  return r;
}

/** Capa 3: <title> como último recurso. */
export function extractTitle(doc: Document): ImportedOffer {
  const raw = doc.querySelector("title")?.textContent?.trim();
  if (!raw) return {};
  // Limpia sufijos típicos: "Cargo en Empresa - Sitio" / "| LinkedIn".
  const cleaned = raw
    .replace(/\s+[|—–-]\s+(linkedin|indeed|glassdoor|infojobs|computedise|jobrapido|occ\b).*$/i, "")
    .replace(/\s+en\s+[^|]{1,40}$/i, (m) => (m.length < 45 ? "" : m))
    .trim();
  return { title: cleaned || raw };
}

/** Heurística de salario desde texto libre ("$45k/year", "30-50 €/h"). */
export function parseSalaryText(text: string): Pick<ImportedOffer, "salary_amount" | "salary_period"> {
  const m = text.match(/(\d[\d.,\s]{2,})\s*([kK])?/);
  if (!m) return {};
  let n = Number(m[1].replace(/[\s.,]/g, ""));
  if (m[2]) n *= 1000;
  if (!Number.isFinite(n) || n <= 0) return {};
  const t = text.toLowerCase();
  let period: SalaryPeriod = "monthly";
  if (/\b(hora|hour|\/h|ph\b|€\/h|\$\/h)/.test(t)) period = "hourly";
  else if (/\b(día|dia|day|\/d)\b/.test(t)) period = "daily";
  else if (/semana|week/.test(t)) period = "weekly";
  else if (/año|anio|year|annual|\/yr|\/year/.test(t)) {
    period = "monthly";
    n = Math.round(n / 12);
  }
  return { salary_amount: n, salary_period: period };
}
