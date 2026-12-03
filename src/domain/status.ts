// Pipeline de estados de una oportunidad. ÚNICA fuente de verdad:
// la BD (CHECK), la UI (colores/orden/filtros) y los tests leen de aquí.

export type OpportunityStatus =
  | "saved"
  | "applied"
  | "interview"
  | "technical_test"
  | "offer"
  | "hired"
  | "rejected"
  | "withdrawn";

export interface StatusMeta {
  id: OpportunityStatus;
  /** Variable CSS --c-* del tema (light/dark la resuelven las variables). */
  colorVar: string;
  /** Clase Tailwind de texto (resuelve a la misma variable --c-*). */
  textClass: string;
  /** Clase Tailwind de fondo para dots/badges. */
  dotClass: string;
  /** Estado final: no hay paso siguiente en el pipeline. */
  isFinal: boolean;
  /** Posición en el pipeline (0 = saved). */
  order: number;
}

const FINAL = new Set<OpportunityStatus>(["hired", "rejected", "withdrawn"]);

const RAW: {
  id: OpportunityStatus;
  colorVar: string;
  textClass: string;
  dotClass: string;
}[] = [
  { id: "saved", colorVar: "--c-neutral-500", textClass: "text-neutral-500", dotClass: "bg-neutral-500" },
  { id: "applied", colorVar: "--c-blue-600", textClass: "text-blue-600", dotClass: "bg-blue-600" },
  { id: "interview", colorVar: "--c-amber-500", textClass: "text-amber-500", dotClass: "bg-amber-500" },
  { id: "technical_test", colorVar: "--c-yellow-500", textClass: "text-yellow-500", dotClass: "bg-yellow-500" },
  { id: "offer", colorVar: "--c-green-500", textClass: "text-green-500", dotClass: "bg-green-500" },
  { id: "hired", colorVar: "--c-green-600", textClass: "text-green-600", dotClass: "bg-green-600" },
  { id: "rejected", colorVar: "--c-red-500", textClass: "text-red-500", dotClass: "bg-red-500" },
  { id: "withdrawn", colorVar: "--c-neutral-400", textClass: "text-neutral-400", dotClass: "bg-neutral-400" },
];

export const OPPORTUNITY_STATUSES: readonly StatusMeta[] = RAW.map(
  (s, order) => ({ ...s, isFinal: FINAL.has(s.id), order }),
);

/** Estados activos del pipeline (columnas "vivas" del kanban). */
export const PIPELINE_STATUSES: readonly StatusMeta[] = OPPORTUNITY_STATUSES.filter(
  (s) => !s.isFinal,
);

/** Estados finales. */
export const FINAL_STATUSES: readonly OpportunityStatus[] = OPPORTUNITY_STATUSES
  .filter((s) => s.isFinal)
  .map((s) => s.id);

/** Orden canónico de estados (índice = posición en el pipeline). */
export const STATUS_ORDER: readonly OpportunityStatus[] = OPPORTUNITY_STATUSES.map(
  (s) => s.id,
);

const BY_ID = new Map(OPPORTUNITY_STATUSES.map((s) => [s.id, s]));

export function statusMeta(id: OpportunityStatus): StatusMeta {
  const meta = BY_ID.get(id);
  if (!meta) throw new Error(`estado desconocido: ${id}`);
  return meta;
}

export function isFinalStatus(id: OpportunityStatus): boolean {
  return FINAL.has(id);
}

export function statusIndex(id: OpportunityStatus): number {
  return STATUS_ORDER.indexOf(id);
}

const LEGACY: Record<string, OpportunityStatus> = { pending: "applied" };

/**
 * Normaliza un estado proveniente de datos externos (backups viejos,
 * CSV, deep links). `pending` → `applied`; valores desconocidos → `saved`.
 */
export function normalizeLegacyStatus(raw: unknown): OpportunityStatus {
  if (typeof raw !== "string") return "saved";
  const mapped = LEGACY[raw] ?? raw;
  return BY_ID.has(mapped as OpportunityStatus)
    ? (mapped as OpportunityStatus)
    : "saved";
}
