import { getDb } from "./client";
import type { ActivityEntry, ActivityKind } from "./types";

const now = () => new Date().toISOString();

export async function listActivity(
  opportunityId: string,
): Promise<ActivityEntry[]> {
  const db = await getDb();
  return db.select<ActivityEntry[]>(
    `SELECT * FROM opportunity_activity
     WHERE opportunity_id = ?
     ORDER BY occurred_at DESC, created_at DESC`,
    [opportunityId],
  );
}

export interface ActivityInput {
  opportunity_id: string;
  kind: ActivityKind;
  body?: string;
  meta?: string | null;
  occurred_at?: string;
}

export async function addActivity(input: ActivityInput): Promise<string> {
  const db = await getDb();
  const id = crypto.randomUUID();
  await db.execute(
    `INSERT INTO opportunity_activity
      (id, opportunity_id, kind, body, meta, occurred_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.opportunity_id,
      input.kind,
      input.body ?? "",
      input.meta ?? null,
      input.occurred_at ?? now(),
    ],
  );
  return id;
}

/** Registra un cambio de estado en el historial de la oportunidad. */
export async function logStatusChange(
  db: Awaited<ReturnType<typeof getDb>>,
  opportunityId: string,
  from: string,
  to: string,
): Promise<void> {
  await db.execute(
    `INSERT INTO opportunity_activity
      (id, opportunity_id, kind, body, meta, occurred_at)
     VALUES (?, ?, 'status_change', '', ?, ?)`,
    [
      crypto.randomUUID(),
      opportunityId,
      JSON.stringify({ from, to }),
      now(),
    ],
  );
}

export async function updateActivity(
  id: string,
  input: { kind?: ActivityKind; body?: string; occurred_at?: string },
): Promise<void> {
  const db = await getDb();
  const keys = Object.keys(input).filter(
    (k) => (input as Record<string, unknown>)[k] !== undefined,
  );
  if (keys.length === 0) return;
  const setClause = keys.map((k) => `${k} = ?`).join(", ");
  const values = keys.map((k) => (input as Record<string, unknown>)[k]);
  await db.execute(`UPDATE opportunity_activity SET ${setClause} WHERE id = ?`, [
    ...values,
    id,
  ]);
}

export async function removeActivity(id: string): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM opportunity_activity WHERE id = ?", [id]);
}
