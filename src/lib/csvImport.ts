// Importación CSV de oportunidades: mapeo de columnas, normalización
// y validación fila a fila con resumen de errores.

import type { FreelanceInput, OpportunityInput, OpportunityStatus, OpportunityType, PaymentStatus, SalaryPeriod } from "../db/types";
import type { TranslationKey } from "../i18n/translations";
import { normalizeLegacyStatus, OPPORTUNITY_STATUSES } from "../domain/status";

export type CsvField =
  | "type"
  | "company_name"
  | "source_url"
  | "location"
  | "salary_amount"
  | "salary_currency"
  | "salary_period"
  | "status"
  | "is_favorite"
  | "applied_at"
  | "notes"
  | "client_name"
  | "rate_type"
  | "rate_amount"
  | "currency"
  | "estimated_hours"
  | "due_date"
  | "payment_status";

export const CSV_FIELDS: CsvField[] = [
  "type",
  "company_name",
  "source_url",
  "location",
  "salary_amount",
  "salary_currency",
  "salary_period",
  "status",
  "is_favorite",
  "applied_at",
  "notes",
  "client_name",
  "rate_type",
  "rate_amount",
  "currency",
  "estimated_hours",
  "due_date",
  "payment_status",
];

/** mapping: índice de columna CSV → campo de oportunidad ("" = ignorar). */
export type ColumnMapping = Record<number, CsvField | "">;

const HEADER_HINTS: [RegExp, CsvField][] = [
  [/empresa|company|compa|organiza/i, "company_name"],
  [/link|url|enlace|source|fuente|web/i, "source_url"],
  [/ubicaci|location|ciudad|city|lugar|remoto|remote/i, "location"],
  [/salario|salary|sueldo|pay|amount|cantidad/i, "salary_amount"],
  [/moneda|currency|divisa/i, "salary_currency"],
  [/periodo|period|frecuencia|frequency/i, "salary_period"],
  [/estado|status|fase|stage/i, "status"],
  [/favorit|destacad|star/i, "is_favorite"],
  [/fecha.*(postul|apli)|applied|postulacion|application/i, "applied_at"],
  [/tipo|type|modalidad/i, "type"],
  [/nota|note|comentario|comment|observ/i, "notes"],
  [/cliente|client|customer/i, "client_name"],
  [/tarifa.*tipo|rate.*type|por.*(hora|hora|hora)|hourly|fixed|fijo/i, "rate_type"],
  [/tarifa|rate|precio|fee|honorarios/i, "rate_amount"],
  [/moneda.*(freelance|proyecto)|currency/i, "currency"],
  [/horas|hours|estimad/i, "estimated_hours"],
  [/vencimiento|due|entrega|deadline|limite/i, "due_date"],
  [/pago|payment|cobro|paid/i, "payment_status"],
];

/** Adivina el mapeo por nombre de encabezado. */
export function guessMapping(headers: string[]): ColumnMapping {
  const map: ColumnMapping = {};
  const used = new Set<CsvField>();
  headers.forEach((h, i) => {
    for (const [re, field] of HEADER_HINTS) {
      if (re.test(h) && !used.has(field)) {
        map[i] = field;
        used.add(field);
        return;
      }
    }
    map[i] = "";
  });
  return map;
}

const PERIODS: SalaryPeriod[] = ["hourly", "daily", "weekly", "biweekly", "monthly", "project"];
const TYPES: OpportunityType[] = ["job", "freelance"];

const VALID_STATUSES = new Set<string>(OPPORTUNITY_STATUSES.map((s) => s.id));

const STATUS_ALIASES: Record<string, OpportunityStatus> = {
  pending: "applied", pendiente: "applied", postulada: "applied", postuladas: "applied",
  "en curso": "applied", aplicada: "applied", aplicado: "applied",
  entrevista: "interview", entrevistas: "interview",
  "prueba técnica": "technical_test", "prueba tecnica": "technical_test",
  prueba: "technical_test", technical: "technical_test",
  oferta: "offer", ofertas: "offer", propuesta: "offer",
  contratada: "hired", contratado: "hired", "contratada ": "hired", accepted: "hired",
  aceptada: "hired", aceptado: "hired",
  rechazada: "rejected", rechazado: "rejected", declined: "rejected",
  retirada: "withdrawn", retirado: "withdrawn", descartada: "withdrawn",
  abandonada: "withdrawn",
};

function normStatus(v: string): OpportunityStatus | null {
  const s = v.trim().toLowerCase();
  if (!s) return null;
  const alias = STATUS_ALIASES[s];
  if (alias) return alias;
  if (VALID_STATUSES.has(s)) return s as OpportunityStatus;
  // Último intento: normalizador legacy (pending → applied, desconocido → saved).
  const n = normalizeLegacyStatus(s);
  return n === "saved" && s !== "saved" && s !== "guardada" ? null : n;
}

function normPeriod(v: string): SalaryPeriod {
  const s = v.trim().toLowerCase();
  if (PERIODS.includes(s as SalaryPeriod)) return s as SalaryPeriod;
  if (/hora|hour|h\b/.test(s)) return "hourly";
  if (/día|dia|day|d\b/.test(s)) return "daily";
  if (/semana|week|semanal/.test(s)) return "weekly";
  if (/quincena|biweek/.test(s)) return "biweekly";
  if (/proyecto|project|project-based/.test(s)) return "project";
  return "monthly";
}

function normType(v: string): OpportunityType {
  const s = v.trim().toLowerCase();
  return TYPES.includes(s as OpportunityType)
    ? (s as OpportunityType)
    : /freelance|freel|contract|contrato/.test(s)
      ? "freelance"
      : "job";
}

function normDate(v: string): string | undefined {
  const s = v.trim();
  if (!s) return undefined;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export interface CsvRowError {
  key: TranslationKey;
  vars?: Record<string, string | number>;
}

export interface CsvRowResult {
  input?: OpportunityInput;
  /** Detalles freelance si la fila trae columnas de freelance. */
  freelance?: FreelanceInput;
  error?: CsvRowError;
  rowNumber: number; // 1-based incluyendo encabezado
}

/** Convierte filas CSV (sin encabezado) a OpportunityInput según el mapeo. */
export function rowsToOpportunities(
  rows: string[][],
  mapping: ColumnMapping,
): CsvRowResult[] {
  return rows.map((cells, i) => {
    const rowNumber = i + 2; // +1 encabezado, +1 base 1
    const get = (field: CsvField): string => {
      for (const [col, f] of Object.entries(mapping)) {
        if (f === field) return cells[Number(col)]?.trim() ?? "";
      }
      return "";
    };

    const company = get("company_name");
    if (!company) return { error: { key: "csvf.errNoCompany" }, rowNumber };

    const salaryRaw = get("salary_amount").replace(/[^\d.,-]/g, "").replace(",", ".");
    const salary = salaryRaw ? Number(salaryRaw) : null;
    if (salaryRaw && (!Number.isFinite(salary) || (salary ?? 0) < 0)) {
      return { error: { key: "csvf.errSalaryNotNumber" }, rowNumber };
    }

    const statusRaw = get("status");
    const status = statusRaw ? normStatus(statusRaw) : null;
    if (statusRaw && !status)
      return {
        error: { key: "csvf.errUnknownStatus", vars: { status: statusRaw } },
        rowNumber,
      };

    const fav = get("is_favorite").toLowerCase();
    const input: OpportunityInput = {
      type: normType(get("type")),
      company_name: company,
      source_url: get("source_url") || null,
      location: get("location") || null,
      salary_amount: salary,
      salary_currency: get("salary_currency") || "USD",
      salary_period: normPeriod(get("salary_period")),
      status: status ?? "applied",
      is_favorite: ["1", "true", "si", "sí", "yes", "x"].includes(fav),
      applied_at: normDate(get("applied_at")),
      notes: get("notes") || null,
    };

    // Columnas freelance: solo se emiten si hay al menos un dato.
    const num = (v: string) => {
      const n = Number(v.replace(/[^\d.,-]/g, "").replace(",", "."));
      return Number.isFinite(n) ? n : null;
    };
    const freelance: FreelanceInput = {
      client_name: get("client_name") || null,
      rate_type: (() => {
        const s = get("rate_type").toLowerCase();
        return s === "hourly" || /hora|hour/.test(s)
          ? "hourly"
          : s === "fixed" || /fijo|fixed|project|proyecto/.test(s)
            ? "fixed"
            : null;
      })(),
      rate_amount: num(get("rate_amount")),
      currency: get("currency") || undefined,
      estimated_hours: num(get("estimated_hours")),
      due_date: normDate(get("due_date")) ?? null,
      payment_status: (() => {
        const s = get("payment_status").trim().toLowerCase();
        if (!s) return "unpaid" as PaymentStatus;
        const map: Record<string, PaymentStatus> = {
          unpaid: "unpaid", "sin pagar": "unpaid", pendiente: "unpaid",
          invoiced: "invoiced", facturada: "invoiced", facturado: "invoiced",
          partial: "partial", parcial: "partial", "pago parcial": "partial",
          paid: "paid", pagada: "paid", pagado: "paid", cobrada: "paid",
          cobrando: "partial",
        };
        return map[s] ?? "unpaid";
      })(),
    };
    const hasFreelance =
      freelance.client_name ||
      freelance.rate_type ||
      freelance.rate_amount != null ||
      freelance.estimated_hours != null ||
      freelance.due_date ||
      get("payment_status");
    return { input, freelance: hasFreelance ? freelance : undefined, rowNumber };
  });
}
