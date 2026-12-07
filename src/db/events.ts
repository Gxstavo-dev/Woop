import { getDb } from "./client";
import type { AppEvent, EventInput, EventOccurrence } from "./types";
import { expandOccurrences } from "../domain/recurrence";

const EVENT_COLS = `id, opportunity_id, title, starts_at, ends_at, location, created_at,
  deleted_at, recurrence_rule, recurrence_exdates, recurrence_parent_id`;

async function listEventRows(): Promise<AppEvent[]> {
  const db = await getDb();
  return db.select<AppEvent[]>(
    `SELECT ${EVENT_COLS} FROM events WHERE deleted_at IS NULL`,
  );
}

/** Filas crudas (sin expandir recurrencias) — para exportar series con RRULE. */
export async function listRawEvents(): Promise<AppEvent[]> {
  return listEventRows();
}

/** Ocurrencia expandida con datos de la oportunidad (para agenda/listas). */
function toOccurrence(ev: AppEvent, startsAt: string, endsAt: string | null): EventOccurrence {
  return {
    ...ev,
    series_starts_at: ev.starts_at,
    starts_at: startsAt,
    ends_at: endsAt,
    occurrence_start: startsAt,
    is_recurrence: !!ev.recurrence_rule,
    occurrence_id: `${ev.id}@${startsAt}`,
  };
}

function expandRow(
  ev: AppEvent,
  rangeStart: Date,
  rangeEnd: Date,
): EventOccurrence[] {
  return expandOccurrences(ev, rangeStart, rangeEnd).map((o) =>
    toOccurrence(ev, o.starts_at, o.ends_at),
  );
}

/**
 * Eventos (expandiendo recurrencias) que se solapan con [rangeStart, rangeEnd]
 * según su starts_at. Devuelve ocurrencias ordenadas.
 */
export async function listEventsInRange(
  rangeStart: Date,
  rangeEnd: Date,
  opts?: { opportunityId?: string },
): Promise<EventOccurrence[]> {
  const rows = await listEventRows();
  const out: EventOccurrence[] = [];
  for (const ev of rows) {
    if (opts?.opportunityId && ev.opportunity_id !== opts.opportunityId) continue;
    out.push(...expandRow(ev, rangeStart, rangeEnd));
  }
  return out.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}

/**
 * Todos los eventos en una ventana amplia razonable (dashboard).
 * Las series se expanden de -6 meses a +18 meses para no crecer sin límite.
 */
export async function listAllEvents(): Promise<EventOccurrence[]> {
  const now = Date.now();
  const from = new Date(now - 183 * 86400_000);
  const to = new Date(now + 548 * 86400_000);
  return listEventsInRange(from, to);
}

export async function listEventsByMonth(
  year: number,
  month: number,
): Promise<EventOccurrence[]> {
  const m = String(month + 1).padStart(2, "0");
  const start = new Date(`${year}-${m}-01T00:00:00`);
  const end = new Date(`${year}-${m}-01T00:00:00`);
  end.setMonth(end.getMonth() + 1);
  return listEventsInRange(start, end);
}

function startOfWeek(date: Date, firstDay: number): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const diff = (d.getDay() - firstDay + 7) % 7;
  d.setDate(d.getDate() - diff);
  return d;
}

/** Agenda semanal con datos de la oportunidad (filtro opcional por estado). */
export async function listEventsByWeek(
  date: Date,
  opts?: { status?: string; firstDayOfWeek?: number; opportunityId?: string },
): Promise<(EventOccurrence & { company_name: string; status: string })[]> {
  const db = await getDb();
  const start = startOfWeek(date, opts?.firstDayOfWeek ?? 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);

  let sql = `SELECT e.*, o.company_name, o.status
     FROM events e JOIN opportunities o ON o.id = e.opportunity_id
     WHERE e.deleted_at IS NULL AND o.deleted_at IS NULL`;
  const params: unknown[] = [];
  if (opts?.status) {
    sql += " AND o.status = ?";
    params.push(opts.status);
  }
  if (opts?.opportunityId) {
    sql += " AND e.opportunity_id = ?";
    params.push(opts.opportunityId);
  }
  const rows = await db.select<(AppEvent & { company_name: string; status: string })[]>(
    sql,
    params,
  );
  const out: (EventOccurrence & { company_name: string; status: string })[] = [];
  for (const ev of rows) {
    for (const o of expandOccurrences(ev, start, end)) {
      out.push({
        ...ev,
        company_name: ev.company_name,
        status: ev.status,
        series_starts_at: ev.starts_at,
        starts_at: o.starts_at,
        ends_at: o.ends_at,
        occurrence_start: o.occurrence_start,
        is_recurrence: o.is_recurrence,
        occurrence_id: `${ev.id}@${o.starts_at}`,
      });
    }
  }
  return out.sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}

export async function createEvent(input: EventInput): Promise<string> {
  const db = await getDb();
  const id = crypto.randomUUID();
  await db.execute(
    `INSERT INTO events (id, opportunity_id, title, starts_at, ends_at, location, recurrence_rule)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.opportunity_id,
      input.title,
      input.starts_at,
      input.ends_at ?? null,
      input.location ?? null,
      input.recurrence_rule ?? null,
    ],
  );
  return id;
}

export async function updateEvent(
  id: string,
  fields: Partial<EventInput>,
): Promise<void> {
  const db = await getDb();
  const allowed = ["title", "starts_at", "ends_at", "location", "recurrence_rule"] as const;
  const entries = allowed
    .filter((k) => fields[k] !== undefined)
    .map((k) => [k, fields[k] ?? null] as const);
  if (!entries.length) return;
  const setClause = entries.map(([k]) => `${k} = ?`).join(", ");
  await db.execute(`UPDATE events SET ${setClause} WHERE id = ?`, [
    ...entries.map(([, v]) => v),
    id,
  ]);
}

/** Añade una ocurrencia a la lista de exdates (ISO separadas por coma). */
export async function addEventExdate(id: string, occurrenceIso: string): Promise<void> {
  const db = await getDb();
  const rows = await db.select<{ recurrence_exdates: string | null }[]>(
    "SELECT recurrence_exdates FROM events WHERE id = ?",
    [id],
  );
  const set = new Set(
    (rows[0]?.recurrence_exdates ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
  set.add(new Date(occurrenceIso).toISOString());
  await db.execute("UPDATE events SET recurrence_exdates = ? WHERE id = ?", [
    [...set].join(","),
    id,
  ]);
}

/** Quita una ocurrencia de las exdates. */
export async function removeEventExdate(id: string, occurrenceIso: string): Promise<void> {
  const db = await getDb();
  const rows = await db.select<{ recurrence_exdates: string | null }[]>(
    "SELECT recurrence_exdates FROM events WHERE id = ?",
    [id],
  );
  const iso = new Date(occurrenceIso).toISOString();
  const rest = (rows[0]?.recurrence_exdates ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s && s !== iso);
  await db.execute("UPDATE events SET recurrence_exdates = ? WHERE id = ?", [
    rest.join(",") || null,
    id,
  ]);
}

/**
 * Borra una ocurrencia: en series añade un exdate; en eventos simples borra la fila.
 */
export async function deleteEventOccurrence(
  id: string,
  occurrenceIso: string,
): Promise<void> {
  const rows = await listEventRows();
  const ev = rows.find((r) => r.id === id);
  if (ev?.recurrence_rule) {
    await addEventExdate(id, occurrenceIso);
  } else {
    await removeEvent(id);
  }
}

/**
 * Edita una ocurrencia: en series crea un evento simple sustituto (con
 * recurrence_parent_id apuntando a la serie) y excluye la ocurrencia original.
 */
export async function editEventOccurrence(
  id: string,
  occurrenceIso: string,
  replacement: Omit<EventInput, "opportunity_id">,
): Promise<string | null> {
  const rows = await listEventRows();
  const ev = rows.find((r) => r.id === id);
  if (!ev?.recurrence_rule) {
    await updateEvent(id, replacement);
    return null;
  }
  const newId = await createEvent({ ...replacement, opportunity_id: ev.opportunity_id });
  const db = await getDb();
  await db.execute("UPDATE events SET recurrence_parent_id = ? WHERE id = ?", [id, newId]);
  await addEventExdate(id, occurrenceIso);
  return newId;
}

/** Borrado suave: el evento pasa a la papelera. */
export async function removeEvent(id: string): Promise<void> {
  const db = await getDb();
  await db.execute(
    "UPDATE events SET deleted_at = ? WHERE id = ?",
    [new Date().toISOString(), id],
  );
}

export async function restoreEvent(id: string): Promise<void> {
  const db = await getDb();
  await db.execute("UPDATE events SET deleted_at = NULL WHERE id = ?", [id]);
}

export interface TrashedEvent {
  id: string;
  title: string;
  starts_at: string;
  company_name: string;
  deleted_at: string;
}

export async function listTrashedEvents(): Promise<TrashedEvent[]> {
  const db = await getDb();
  return db.select<TrashedEvent[]>(
    `SELECT e.id, e.title, e.starts_at, e.deleted_at, o.company_name
     FROM events e JOIN opportunities o ON o.id = e.opportunity_id
     WHERE e.deleted_at IS NOT NULL
     ORDER BY e.deleted_at DESC`,
  );
}

/** Borrado definitivo de un evento (también purga sus notificaciones). */
export async function purgeEvent(id: string): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM events WHERE id = ?", [id]);
}

/**
 * Vaciado automático de eventos en papelera. Devuelve cuántos se purgaron.
 * Los eventos de ofertas purgadas ya no existen (FK en cascada).
 */
export async function purgeExpiredEvents(days: number): Promise<number> {
  const db = await getDb();
  const cutoff = new Date(Date.now() - days * 86400_000).toISOString();
  const stale = await db.select<{ id: string }[]>(
    "SELECT id FROM events WHERE deleted_at IS NOT NULL AND deleted_at < ?",
    [cutoff],
  );
  for (const r of stale) await purgeEvent(r.id);
  return stale.length;
}

/* ---------- Notificaciones por ocurrencia ---------- */

export async function markOccurrenceNotified(
  eventId: string,
  occurrenceIso: string,
): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT OR IGNORE INTO event_notifications (event_id, occurrence_start)
     VALUES (?, ?)`,
    [eventId, new Date(occurrenceIso).toISOString()],
  );
}

export interface DueNotification {
  event: AppEvent;
  occurrence_start: string;
  title: string;
  starts_at: string;
  company_name: string | null;
}

/**
 * Ocurrencias cuya hora de aviso (starts_at - reminderMinutes) ya pasó:
 * - starts_at no más de 1 h en el pasado (no revivir eventos viejos)
 * - aún no notificadas
 * Marca las devueltas como notificadas.
 */
export async function collectDueNotifications(
  reminderMinutes: number,
  now: Date = new Date(),
): Promise<DueNotification[]> {
  const db = await getDb();
  const reminderMs = reminderMinutes * 60_000;
  const windowStart = new Date(now.getTime() - 3600_000); // starts_at >= now-1h
  const windowEnd = new Date(now.getTime() + reminderMs + 60_000);
  const rows = await listEventRows();

  const occurrences: { ev: AppEvent; occStart: string }[] = [];
  for (const ev of rows) {
    for (const o of expandOccurrences(ev, windowStart, windowEnd)) {
      occurrences.push({ ev, occStart: o.starts_at });
    }
  }
  if (!occurrences.length) return [];

  const notified = await db.select<{ event_id: string; occurrence_start: string }[]>(
    "SELECT event_id, occurrence_start FROM event_notifications",
  );
  const done = new Set(notified.map((n) => `${n.event_id}|${n.occurrence_start}`));

  const due = occurrences.filter(({ ev, occStart }) => {
    const startT = new Date(occStart).getTime();
    if (startT - now.getTime() > reminderMs) return false; // aún no toca avisar
    if (done.has(`${ev.id}|${new Date(occStart).toISOString()}`)) return false;
    return true;
  });

  for (const d of due) {
    await markOccurrenceNotified(d.ev.id, d.occStart);
  }
  const oppIds = [...new Set(due.map((d) => d.ev.opportunity_id))];
  const names = new Map<string, string>();
  if (oppIds.length) {
    const ph = oppIds.map(() => "?").join(",");
    const opps = await db.select<{ id: string; company_name: string }[]>(
      `SELECT id, company_name FROM opportunities WHERE id IN (${ph})`,
      oppIds,
    );
    for (const o of opps) names.set(o.id, o.company_name);
  }
  return due.map(({ ev, occStart }) => ({
    event: ev,
    occurrence_start: occStart,
    title: ev.title,
    starts_at: occStart,
    company_name: names.get(ev.opportunity_id) ?? null,
  }));
}
