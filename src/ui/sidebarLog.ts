import type { EventOccurrence, Opportunity } from "../db/types";

export type LogKind = "applied" | "status" | "event" | "created";

export interface LogEntry {
  ts: string;
  kind: LogKind;
  text: string;
}

/** Construye el registro del sidebar a partir de ofertas y eventos reales. */
export function buildSidebarLog(
  opportunities: Opportunity[],
  events: EventOccurrence[],
  statusLabel: (status: Opportunity["status"]) => string,
  now = Date.now(),
  limit = 16,
): LogEntry[] {
  const byId = new Map(opportunities.map((o) => [o.id, o]));
  const entries: LogEntry[] = [];

  for (const o of opportunities) {
    entries.push({ ts: o.applied_at, kind: "applied", text: o.company_name });

    if (
      o.status_changed_at &&
      Math.abs(
        new Date(o.status_changed_at).getTime() -
          new Date(o.applied_at).getTime(),
      ) >
        60_000
    ) {
      entries.push({
        ts: o.status_changed_at,
        kind: "status",
        text: `${statusLabel(o.status)} · ${o.company_name}`,
      });
    }

    if (
      Math.abs(
        new Date(o.created_at).getTime() - new Date(o.applied_at).getTime(),
      ) >
      60_000
    ) {
      entries.push({
        ts: o.created_at,
        kind: "created",
        text: o.company_name,
      });
    }
  }

  for (const ev of events) {
    if (new Date(ev.occurrence_start).getTime() > now) continue;
    const company = byId.get(ev.opportunity_id)?.company_name;
    entries.push({
      ts: ev.occurrence_start,
      kind: "event",
      text: company ? `${ev.title} · ${company}` : ev.title,
    });
  }

  return entries
    .filter((e) => Number.isFinite(new Date(e.ts).getTime()))
    .sort((a, b) => b.ts.localeCompare(a.ts))
    .slice(0, limit);
}
