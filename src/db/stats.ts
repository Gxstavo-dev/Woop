// Estadísticas de oportunidades: embudo, tasas, tiempos de respuesta,
// actividad semanal, fuentes y sueldos normalizados a mensual.
// La computación es pura (filas → Stats) para testear sin base de datos.

import { getDb } from "./client";
import { statusIndex, type OpportunityStatus } from "../domain/status";
import type { OpportunityType, SalaryPeriod } from "./types";

export type StatsRange = "7d" | "30d" | "90d" | "all";
export type StatsTypeFilter = "all" | "job" | "freelance";

export interface StatsFilters {
  range: StatsRange;
  type: StatsTypeFilter;
}

export const DEFAULT_STATS_FILTERS: StatsFilters = { range: "all", type: "all" };

interface OppRow {
  id: string;
  type: OpportunityType;
  status: OpportunityStatus;
  source_url: string | null;
  salary_amount: number | null;
  salary_currency: string;
  salary_period: SalaryPeriod;
  applied_at: string | null;
  created_at: string;
}

interface ActivityRow {
  opportunity_id: string;
  kind: string;
  meta: string | null;
  occurred_at: string;
}

// ---------------------------------------------------------------------------
// Factores de normalización a sueldo mensual (documentados):
//   hourly   ×173.33  (40 h/sem × 52 sem / 12)
//   daily    ×173.33/5 (jornada de 5 días)
//   weekly   ×4.333   (52/12)
//   biweekly ×2.167   (26/12)
//   monthly  ×1
//   project  → no normalizable a mensual (se excluye)
// ---------------------------------------------------------------------------
export function monthlyFactor(period: SalaryPeriod): number | null {
  switch (period) {
    case "hourly": return 173.33;
    case "daily": return 34.67;
    case "weekly": return 4.333;
    case "biweekly": return 2.167;
    case "monthly": return 1;
    case "project": return null;
  }
}

export function toMonthly(amount: number, period: SalaryPeriod): number | null {
  const f = monthlyFactor(period);
  return f === null ? null : Math.round(amount * f * 100) / 100;
}

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

// ---------------------------------------------------------------------------
// Tipos de salida
// ---------------------------------------------------------------------------
export interface FunnelStage {
  stage: OpportunityStatus;
  count: number;
  /** % respecto a la etapa anterior (null en la primera). */
  pctFromPrev: number | null;
}

export interface StatsResult {
  funnel: FunnelStage[];
  applied: number;
  responseRate: number | null;   // % de applied que recibieron respuesta
  interviewRate: number | null;  // % de applied que llegaron a entrevista+
  successRate: number | null;    // hired / (hired + rejected)
  avgDaysToResponse: number | null;
  medianDaysToResponse: number | null;
  weekly: { week: string; count: number }[];   // últimas 12 semanas ISO
  sources: { domain: string; count: number }[];
  salaries: { currency: string; avgMonthly: number; count: number }[];
}

const FUNNEL_STAGES: OpportunityStatus[] = [
  "applied", "interview", "technical_test", "offer", "hired",
];

function parseMeta(meta: string | null): { from?: string; to?: string } {
  if (!meta) return {};
  try {
    return JSON.parse(meta) as { from?: string; to?: string };
  } catch {
    return {};
  }
}

function domainOf(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

function isoWeekKey(d: Date): string {
  // Semana ISO: "2026-W03"
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/**
 * Cómputo puro: dado un conjunto de oportunidades y su actividad de
 * status_change, produce todas las métricas.
 */
export function computeStats(opps: OppRow[], activity: ActivityRow[]): StatsResult {
  // Etapas alcanzadas por oferta: estado actual + todos los `to` de la actividad.
  const reachedByOpp = new Map<string, Set<OpportunityStatus>>();
  const mark = (id: string, s: string) => {
    if (!reachedByOpp.has(id)) reachedByOpp.set(id, new Set());
    reachedByOpp.get(id)!.add(s as OpportunityStatus);
  };
  for (const o of opps) {
    // Inferencia desde el estado actual (fallback cuando falta actividad):
    // - estados del pipeline → todas las etapas hasta él
    // - hired → pipeline completo
    // - rejected/withdrawn → solo "applied" (rechazo/abandono no implica hired)
    // - saved → nada
    if (o.status === "hired") {
      for (const st of FUNNEL_STAGES) mark(o.id, st);
    } else if (o.status === "rejected" || o.status === "withdrawn") {
      mark(o.id, "applied");
    } else {
      const cur = statusIndex(o.status);
      for (const st of FUNNEL_STAGES) {
        if (statusIndex(st) <= cur) mark(o.id, st);
      }
    }
  }
  for (const a of activity) {
    if (a.kind !== "status_change") continue;
    const { to } = parseMeta(a.meta);
    if (to) mark(a.opportunity_id, to as OpportunityStatus);
  }

  const reached = (stage: OpportunityStatus) =>
    opps.filter((o) => reachedByOpp.get(o.id)?.has(stage)).length;

  const funnel: FunnelStage[] = FUNNEL_STAGES.map((stage, i) => {
    const count = reached(stage);
    const prev = i === 0 ? null : reached(FUNNEL_STAGES[i - 1]);
    return {
      stage,
      count,
      pctFromPrev: prev && prev > 0 ? Math.round((count / prev) * 1000) / 10 : null,
    };
  });

  const appliedIdx = statusIndex("applied");
  const applied = reached("applied");
  const responded = opps.filter((o) => {
    const set = reachedByOpp.get(o.id);
    if (!set?.has("applied")) return false;
    // Rechazo también es respuesta; solo withdrawn no cuenta.
    if (o.status === "rejected") return true;
    return [...set].some(
      (s) => statusIndex(s) > appliedIdx && s !== "withdrawn",
    );
  }).length;

  // Decididas = hired + rejected (estado actual o actividad).
  const rejectedCount = opps.filter(
    (o) => o.status === "rejected" || reachedByOpp.get(o.id)?.has("rejected"),
  ).length;
  const hiredCount = reached("hired");
  const decided = hiredCount + rejectedCount;

  // Tiempo postulación → primera respuesta (primer status_change posterior a applied).
  const responseDays: number[] = [];
  for (const o of opps) {
    const set = reachedByOpp.get(o.id);
    if (!set?.has("applied")) continue;
    const appliedAt = o.applied_at ?? o.created_at;
    const t0 = new Date(appliedAt).getTime();
    if (Number.isNaN(t0)) continue;
    const changes = activity
      .filter((a) => a.opportunity_id === o.id && a.kind === "status_change")
      .map((a) => ({ at: new Date(a.occurred_at).getTime(), to: parseMeta(a.meta).to }))
      .filter((c) => !Number.isNaN(c.at) && c.at > t0 && c.to)
      .sort((a, b) => a.at - b.at);
    const first = changes.find(
      (c) => c.to && statusIndex(c.to as OpportunityStatus) > appliedIdx && c.to !== "withdrawn",
    );
    if (first) responseDays.push((first.at - t0) / 86400000);
  }

  // Postulaciones por semana ISO (últimas 12).
  const byWeek = new Map<string, number>();
  for (const o of opps) {
    const d = new Date(o.applied_at ?? o.created_at);
    if (Number.isNaN(d.getTime())) continue;
    const w = isoWeekKey(d);
    byWeek.set(w, (byWeek.get(w) ?? 0) + 1);
  }
  const weeks = [...byWeek.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-12)
    .map(([week, count]) => ({ week, count }));

  // Fuentes por dominio.
  const byDomain = new Map<string, number>();
  for (const o of opps) {
    const d = domainOf(o.source_url) ?? "(sin link)";
    byDomain.set(d, (byDomain.get(d) ?? 0) + 1);
  }
  const sources = [...byDomain.entries()]
    .map(([domain, count]) => ({ domain, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  // Sueldo medio mensual por moneda (sin mezclar monedas).
  const byCurrency = new Map<string, { sum: number; n: number }>();
  for (const o of opps) {
    if (o.salary_amount == null) continue;
    const monthly = toMonthly(o.salary_amount, o.salary_period);
    if (monthly == null) continue;
    const cur = o.salary_currency || "USD";
    const e = byCurrency.get(cur) ?? { sum: 0, n: 0 };
    e.sum += monthly;
    e.n++;
    byCurrency.set(cur, e);
  }
  const salaries = [...byCurrency.entries()]
    .map(([currency, e]) => ({
      currency,
      avgMonthly: Math.round((e.sum / e.n) * 100) / 100,
      count: e.n,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    funnel,
    applied,
    responseRate: applied ? Math.round((responded / applied) * 1000) / 10 : null,
    interviewRate: applied ? Math.round((reached("interview") / applied) * 1000) / 10 : null,
    successRate: decided ? Math.round((hiredCount / decided) * 1000) / 10 : null,
    avgDaysToResponse:
      responseDays.length
        ? Math.round((responseDays.reduce((a, b) => a + b, 0) / responseDays.length) * 10) / 10
        : null,
    medianDaysToResponse: (() => {
      const m = median(responseDays);
      return m === null ? null : Math.round(m * 10) / 10;
    })(),
    weekly: weeks,
    sources,
    salaries,
  };
}

// ---------------------------------------------------------------------------
// SQL
// ---------------------------------------------------------------------------
function rangeCutoff(range: StatsRange): string | null {
  if (range === "all") return null;
  const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
  return new Date(Date.now() - days * 86400000).toISOString();
}

/** Estadísticas completas aplicando filtros de rango y tipo. */
export async function getStats(filters: StatsFilters): Promise<StatsResult> {
  const db = await getDb();
  const cutoff = rangeCutoff(filters.range);
  const params: (string | number)[] = [];
  let where = "deleted_at IS NULL";
  if (cutoff) {
    where += " AND COALESCE(applied_at, created_at) >= ?";
    params.push(cutoff);
  }
  if (filters.type !== "all") {
    where += " AND type = ?";
    params.push(filters.type);
  }

  const oppRows = await db.select<OppRow[]>(
    `SELECT id, type, status, source_url, salary_amount, salary_currency,
            salary_period, applied_at, created_at
     FROM opportunities WHERE ${where}`,
    params,
  );

  const ids = oppRows.map((o) => o.id);
  let activity: ActivityRow[] = [];
  if (ids.length) {
    const placeholders = ids.map(() => "?").join(",");
    activity = await db.select<ActivityRow[]>(
      `SELECT opportunity_id, kind, meta, occurred_at
       FROM opportunity_activity
       WHERE kind = 'status_change' AND opportunity_id IN (${placeholders})`,
      ids,
    );
  }
  return computeStats(oppRows, activity);
}
