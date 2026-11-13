import { getDb } from "./client";
import type { AppEvent, EventInput, EventWithOpportunity } from "./types";

export async function listAllEvents(): Promise<AppEvent[]> {
  const db = await getDb();
  return db.select<AppEvent[]>(
    "SELECT * FROM events ORDER BY starts_at",
  );
}

export async function listEventsByMonth(
  year: number,
  month: number,
): Promise<AppEvent[]> {
  const db = await getDb();
  const m = String(month + 1).padStart(2, "0");
  return db.select<AppEvent[]>(
    `SELECT * FROM events
     WHERE strftime('%Y-%m', starts_at) = ?
     ORDER BY starts_at`,
    [`${year}-${m}`],
  );
}

function startOfWeek(date: Date, firstDay: number): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const diff = (d.getDay() - firstDay + 7) % 7;
  d.setDate(d.getDate() - diff);
  return d;
}

export async function listEventsByWeek(
  date: Date,
  opts?: { status?: string; firstDayOfWeek?: number },
): Promise<EventWithOpportunity[]> {
  const db = await getDb();
  const start = startOfWeek(date, opts?.firstDayOfWeek ?? 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  const params: unknown[] = [start.toISOString(), end.toISOString()];
  let sql = `SELECT e.*, o.company_name, o.status
     FROM events e JOIN opportunities o ON o.id = e.opportunity_id
     WHERE e.starts_at >= ? AND e.starts_at < ?`;
  if (opts?.status) {
    sql += " AND o.status = ?";
    params.push(opts.status);
  }
  sql += " ORDER BY e.starts_at";
  return db.select<EventWithOpportunity[]>(sql, params);
}

export async function createEvent(input: EventInput): Promise<string> {
  const db = await getDb();
  const id = crypto.randomUUID();
  await db.execute(
    `INSERT INTO events (id, opportunity_id, title, starts_at, ends_at, location)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.opportunity_id,
      input.title,
      input.starts_at,
      input.ends_at ?? null,
      input.location ?? null,
    ],
  );
  return id;
}

export async function updateEvent(
  id: string,
  fields: Partial<EventInput>,
): Promise<void> {
  const db = await getDb();
  const keys = Object.keys(fields).filter(
    (k) => (fields as Record<string, unknown>)[k] !== undefined,
  );
  if (!keys.length) return;
  const setClause = keys.map((k) => `${k} = ?`).join(", ");
  const values = keys.map((k) => (fields as Record<string, unknown>)[k]);
  await db.execute(`UPDATE events SET ${setClause} WHERE id = ?`, [
    ...values,
    id,
  ]);
}

export async function removeEvent(id: string): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM events WHERE id = ?", [id]);
}

