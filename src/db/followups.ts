import { getDb } from "./client";
import type { Opportunity, OpportunityStatus } from "./types";
import { STATUS_ORDER } from "../domain/status";

export interface FollowUpCandidate {
  opportunity: Opportunity;
  /** Días desde el último contacto/actividad. */
  daysSilent: number;
  /** Último contacto (ISO): max(status_changed_at, última actividad, applied_at). */
  lastTouch: string;
}

const DAY_MS = 86400_000;

/**
 * Oportunidades "sin respuesta": en los estados configurados, sin actividad
 * en N días y sin posponer vigente.
 */
export async function listFollowUps(
  statuses: OpportunityStatus[],
  days: number,
  now: Date = new Date(),
): Promise<FollowUpCandidate[]> {
  if (!statuses.length || days < 1) return [];
  const db = await getDb();
  const placeholders = statuses.map(() => "?").join(",");
  const rows = await db.select<(Opportunity & { last_activity_at: string | null })[]>(
    `SELECT o.*,
       (SELECT MAX(occurred_at) FROM opportunity_activity a
         WHERE a.opportunity_id = o.id) AS last_activity_at
     FROM opportunities o
     WHERE o.deleted_at IS NULL AND o.status IN (${placeholders})`,
    statuses,
  );

  const threshold = now.getTime() - days * DAY_MS;
  const out: FollowUpCandidate[] = [];
  for (const o of rows) {
    if (o.follow_up_snoozed_until && new Date(o.follow_up_snoozed_until).getTime() > now.getTime())
      continue;
    const touches = [o.applied_at, o.status_changed_at, o.last_activity_at]
      .filter((t): t is string => !!t)
      .map((t) => new Date(t).getTime())
      .filter((t) => Number.isFinite(t));
    if (!touches.length) continue;
    const lastTouch = Math.max(...touches);
    if (lastTouch > threshold) continue;
    out.push({
      opportunity: o,
      daysSilent: Math.floor((now.getTime() - lastTouch) / DAY_MS),
      lastTouch: new Date(lastTouch).toISOString(),
    });
  }
  return out.sort((a, b) => a.lastTouch.localeCompare(b.lastTouch));
}

export async function snoozeFollowUp(id: string, days: number): Promise<void> {
  const db = await getDb();
  const until = new Date(Date.now() + days * DAY_MS).toISOString();
  await db.execute(
    "UPDATE opportunities SET follow_up_snoozed_until = ?, updated_at = ? WHERE id = ?",
    [until, new Date().toISOString(), id],
  );
}

export function parseFollowUpStatuses(csv: string): OpportunityStatus[] {
  const valid = new Set<string>(STATUS_ORDER);
  const out = csv
    .split(",")
    .map((s) => s.trim())
    .filter((s) => valid.has(s)) as OpportunityStatus[];
  return [...new Set(out)];
}

/** Renderiza una plantilla de seguimiento con las variables de la oferta. */
export function renderFollowUpTemplate(
  template: string,
  opp: Pick<Opportunity, "company_name" | "notes">,
  contactName: string | null,
  daysSilent: number,
  userName: string,
): string {
  // {{puesto}} = primera línea de notes o company_name como respaldo.
  const puesto =
    opp.notes?.split("\n")[0]?.trim() || opp.company_name;
  const vars: Record<string, string> = {
    empresa: opp.company_name,
    puesto,
    dias: String(daysSilent),
    nombre: contactName ?? "",
    usuario: userName,
  };
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? "");
}
