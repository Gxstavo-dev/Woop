// Subconjunto de RRULE (RFC 5545) para eventos recurrentes:
// FREQ=DAILY|WEEKLY|MONTHLY, INTERVAL=n, UNTIL=yyyymmddThhmmssZ, COUNT=n.
// Se guarda como texto "FREQ=WEEKLY;INTERVAL=1;UNTIL=..." en events.recurrence_rule.

export type RecurrenceFreq = "DAILY" | "WEEKLY" | "MONTHLY";

export interface RecurrenceRule {
  freq: RecurrenceFreq;
  interval: number;
  /** Instante UTC límite (inclusive). */
  until: Date | null;
  /** Máximo de ocurrencias totales (incluye la primera). */
  count: number | null;
}

const FREQS = new Set<RecurrenceFreq>(["DAILY", "WEEKLY", "MONTHLY"]);
const MAX_OCCURRENCES = 400;

export function parseRecurrenceRule(rule: string | null | undefined): RecurrenceRule | null {
  if (!rule?.trim()) return null;
  const parts = new Map<string, string>();
  for (const kv of rule.split(";")) {
    const idx = kv.indexOf("=");
    if (idx > 0)
      parts.set(
        kv.slice(0, idx).trim().toUpperCase(),
        kv.slice(idx + 1).trim().toUpperCase(),
      );
  }
  const freq = parts.get("FREQ") as RecurrenceFreq | undefined;
  if (!freq || !FREQS.has(freq)) return null;
  const interval = Math.max(1, parseInt(parts.get("INTERVAL") ?? "1", 10) || 1);
  const countRaw = parseInt(parts.get("COUNT") ?? "", 10);
  const count = Number.isFinite(countRaw) && countRaw > 0 ? countRaw : null;
  let until: Date | null = null;
  const untilRaw = parts.get("UNTIL");
  if (untilRaw) {
    // Formato iCal básico: 20261231T235959Z (UTC)
    const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/.exec(untilRaw);
    if (m) {
      until = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
    }
  }
  return { freq, interval, until, count };
}

/** Serializa a texto RRULE. Omite INTERVAL=1. */
export function buildRecurrenceRule(rule: RecurrenceRule): string {
  const parts = [`FREQ=${rule.freq}`];
  if (rule.interval > 1) parts.push(`INTERVAL=${rule.interval}`);
  if (rule.count != null) parts.push(`COUNT=${rule.count}`);
  if (rule.until) parts.push(`UNTIL=${toIcalUtc(rule.until)}`);
  return parts.join(";");
}

export function toIcalUtc(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}` +
    `T${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`
  );
}

/** Suma `n` unidades de la frecuencia a `d`, clamp de fin de mes para MONTHLY. */
function addInterval(d: Date, rule: RecurrenceRule, n: number): Date {
  const out = new Date(d.getTime());
  const step = n * rule.interval;
  if (rule.freq === "DAILY") {
    out.setUTCDate(out.getUTCDate() + step);
  } else if (rule.freq === "WEEKLY") {
    out.setUTCDate(out.getUTCDate() + step * 7);
  } else {
    const targetMonth = out.getUTCMonth() + step;
    const targetYear = out.getUTCFullYear() + Math.floor(targetMonth / 12);
    const month = ((targetMonth % 12) + 12) % 12;
    const day = out.getUTCDate();
    // Días por mes del mes destino; clamp si el día no existe (31 → 28/30).
    const daysInMonth = new Date(Date.UTC(targetYear, month + 1, 0)).getUTCDate();
    out.setUTCFullYear(targetYear, month, Math.min(day, daysInMonth));
    out.setUTCHours(d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), 0);
  }
  return out;
}

export interface RecurrenceSource {
  starts_at: string;
  ends_at?: string | null;
  recurrence_rule?: string | null;
  recurrence_exdates?: string | null;
}

export interface Occurrence {
  starts_at: string;
  ends_at: string | null;
  /** Instante original del que deriva (para exdates y notified_at). */
  occurrence_start: string;
  is_recurrence: boolean;
}

function parseExdates(raw: string | null | undefined): Set<string> {
  if (!raw?.trim()) return new Set();
  const out = new Set<string>();
  for (const part of raw.split(",")) {
    const t = part.trim();
    if (!t) continue;
    const d = new Date(t);
    if (!Number.isNaN(d.getTime())) out.add(d.toISOString());
  }
  return out;
}

function durationMs(startsAt: string, endsAt: string | null | undefined): number {
  if (!endsAt) return 0;
  const s = new Date(startsAt).getTime();
  const e = new Date(endsAt).getTime();
  return Number.isFinite(s) && Number.isFinite(e) && e > s ? e - s : 0;
}

/**
 * Expande un evento en sus ocurrencias dentro de [rangeStart, rangeEnd].
 * Devuelve ocurrencias ordenadas; los eventos sin regla devuelven 0 o 1.
 */
export function expandOccurrences(
  ev: RecurrenceSource,
  rangeStart: Date,
  rangeEnd: Date,
): Occurrence[] {
  const start = new Date(ev.starts_at);
  if (Number.isNaN(start.getTime())) return [];
  const rule = parseRecurrenceRule(ev.recurrence_rule);
  const exdates = parseExdates(ev.recurrence_exdates);
  const dur = durationMs(ev.starts_at, ev.ends_at);
  const lo = rangeStart.getTime();
  const hi = rangeEnd.getTime();

  const push = (d: Date): Occurrence | null => {
    const t = d.getTime();
    if (t < lo || t > hi) return null;
    const iso = d.toISOString();
    if (exdates.has(iso)) return null;
    return {
      starts_at: iso,
      ends_at: dur ? new Date(t + dur).toISOString() : null,
      occurrence_start: iso,
      is_recurrence: !!rule,
    };
  };

  if (!rule) {
    const occ = push(start);
    return occ ? [occ] : [];
  }

  const out: Occurrence[] = [];
  const untilT = rule.until ? rule.until.getTime() : Infinity;
  // Avanza desde dtstart hasta pasar rangeEnd; COUNT/UNTIL cortan antes.
  for (let i = 0; i < MAX_OCCURRENCES; i++) {
    const occDate = i === 0 ? start : addInterval(start, rule, i);
    const t = occDate.getTime();
    if (t > untilT) break;
    if (rule.count != null && i >= rule.count) break;
    if (t > hi) break;
    const occ = push(occDate);
    if (occ) out.push(occ);
  }
  return out;
}

/** Primera ocurrencia >= from (o null si la serie terminó). */
export function nextOccurrence(
  ev: RecurrenceSource,
  from: Date,
): Occurrence | null {
  // Ventana amplia: hasta 5 años cubre cualquier regla práctica.
  const end = new Date(from.getTime());
  end.setUTCFullYear(end.getUTCFullYear() + 5);
  const occs = expandOccurrences(ev, from, end);
  return occs[0] ?? null;
}
