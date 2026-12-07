import { getDb } from "./client";
import type {
  FreelanceDetails,
  FreelanceInput,
  FreelanceJob,
  Payment,
} from "./types";

const now = () => new Date().toISOString();

/** Recalcula paid_amount desde payments en la moneda de details. */
async function syncPaidAmount(
  db: Awaited<ReturnType<typeof getDb>>,
  opportunityId: string,
) {
  const det = await db.select<{ currency: string }[]>(
    "SELECT currency FROM freelance_details WHERE opportunity_id = ?",
    [opportunityId],
  );
  const currency = det[0]?.currency ?? "MXN";
  const rows = await db.select<{ paid: number }[]>(
    `SELECT COALESCE(SUM(amount), 0) AS paid FROM payments
     WHERE opportunity_id = ? AND currency = ?`,
    [opportunityId, currency],
  );
  const paid = rows[0]?.paid ?? 0;
  await db.execute(
    "UPDATE freelance_details SET paid_amount = ? WHERE opportunity_id = ?",
    [paid, opportunityId],
  );
}

export async function getFreelanceDetails(
  opportunityId: string,
): Promise<FreelanceDetails | null> {
  const db = await getDb();
  const rows = await db.select<FreelanceDetails[]>(
    "SELECT * FROM freelance_details WHERE opportunity_id = ?",
    [opportunityId],
  );
  return rows[0] ?? null;
}

export async function upsertFreelanceDetails(
  opportunityId: string,
  input: FreelanceInput,
): Promise<void> {
  const db = await getDb();
  const fields: Record<string, unknown> = {
    client_name: input.client_name ?? null,
    rate_type: input.rate_type ?? null,
    rate_amount: input.rate_amount ?? null,
    currency: input.currency ?? "MXN",
    estimated_hours: input.estimated_hours ?? null,
    due_date: input.due_date ?? null,
    payment_status: input.payment_status ?? "unpaid",
    invoiced_at: input.invoiced_at ?? null,
    paid_at: input.paid_at ?? null,
    payment_notes: input.payment_notes ?? null,
  };
  const cols = Object.keys(fields);
  const placeholders = cols.map(() => "?").join(", ");
  const updates = cols.map((c) => `${c} = excluded.${c}`).join(", ");
  await db.execute(
    `INSERT INTO freelance_details (opportunity_id, ${cols.join(", ")})
     VALUES (?, ${placeholders})
     ON CONFLICT(opportunity_id) DO UPDATE SET ${updates}`,
    [opportunityId, ...cols.map((c) => fields[c])],
  );
  await syncPaidAmount(db, opportunityId);
}

export async function deleteFreelanceDetails(
  opportunityId: string,
): Promise<void> {
  const db = await getDb();
  await db.execute(
    "DELETE FROM freelance_details WHERE opportunity_id = ?",
    [opportunityId],
  );
}

export async function listPayments(
  opportunityId: string,
): Promise<Payment[]> {
  const db = await getDb();
  return db.select<Payment[]>(
    "SELECT * FROM payments WHERE opportunity_id = ? ORDER BY paid_at DESC",
    [opportunityId],
  );
}

export async function addPayment(input: {
  opportunity_id: string;
  amount: number;
  currency?: string;
  paid_at?: string;
  note?: string | null;
}): Promise<string> {
  const db = await getDb();
  const id = crypto.randomUUID();
  await db.execute(
    "INSERT INTO payments (id, opportunity_id, amount, currency, paid_at, note) VALUES (?, ?, ?, ?, ?, ?)",
    [
      id,
      input.opportunity_id,
      input.amount,
      input.currency ?? "MXN",
      input.paid_at ?? now(),
      input.note ?? null,
    ],
  );
  await syncPaidAmount(db, input.opportunity_id);
  return id;
}

export async function deletePayment(id: string): Promise<void> {
  const db = await getDb();
  const rows = await db.select<{ opportunity_id: string }[]>(
    "SELECT opportunity_id FROM payments WHERE id = ?",
    [id],
  );
  await db.execute("DELETE FROM payments WHERE id = ?", [id]);
  const oppId = rows[0]?.opportunity_id;
  if (oppId) await syncPaidAmount(db, oppId);
}

/** Vista Cobros: freelance con detalles, opcionalmente solo pendientes. */
export async function listFreelanceJobs(filters?: {
  pendingOnly?: boolean;
  client?: string;
  currency?: string;
}): Promise<FreelanceJob[]> {
  const db = await getDb();
  const where = ["o.type = 'freelance'", "o.deleted_at IS NULL", "fd.opportunity_id IS NOT NULL"];
  const params: unknown[] = [];
  if (filters?.pendingOnly) where.push("fd.payment_status != 'paid'");
  if (filters?.client) {
    where.push("(fd.client_name LIKE ? OR o.company_name LIKE ?)");
    const like = `%${filters.client}%`;
    params.push(like, like);
  }
  if (filters?.currency) {
    where.push("fd.currency = ?");
    params.push(filters.currency);
  }
  return db.select<FreelanceJob[]>(
    `SELECT fd.*, o.company_name, o.source_url, o.location, o.status
     FROM freelance_details fd
     JOIN opportunities o ON o.id = fd.opportunity_id
     WHERE ${where.join(" AND ")}
     ORDER BY fd.due_date IS NULL, fd.due_date ASC`,
    params,
  );
}

/** Totales cobrados por mes (YYYY-MM) agrupados por moneda. */
export async function paidByMonth(): Promise<
  { month: string; currency: string; total: number }[]
> {
  const db = await getDb();
  return db.select<{ month: string; currency: string; total: number }[]>(
    `SELECT strftime('%Y-%m', paid_at) AS month, currency,
            SUM(amount) AS total
     FROM payments
     GROUP BY month, currency
     ORDER BY month DESC`,
  );
}

/** Freelance con due_date próxima o vencida (para avisos). */
export async function listDueFreelance(
  withinDays = 3,
): Promise<FreelanceJob[]> {
  const db = await getDb();
  return db.select<FreelanceJob[]>(
    `SELECT fd.*, o.company_name, o.source_url, o.location, o.status
     FROM freelance_details fd
     JOIN opportunities o ON o.id = fd.opportunity_id
     WHERE o.deleted_at IS NULL
       AND fd.payment_status != 'paid'
       AND fd.due_date IS NOT NULL
       AND date(fd.due_date) <= date('now', '+' || ? || ' days')
     ORDER BY fd.due_date ASC`,
    [withinDays],
  );
}

/** Filas aplanadas oferta+freelance para el CSV (columnas de CSV_COLUMNS). */
export async function listOpportunitiesForCsv(): Promise<
  Record<string, unknown>[]
> {
  const db = await getDb();
  return db.select<Record<string, unknown>[]>(
    `SELECT o.id, o.type, o.company_name, o.source_url, o.location,
            o.salary_amount, o.salary_currency, o.salary_period, o.status,
            o.applied_at, o.notes,
            fd.client_name, fd.rate_type, fd.rate_amount, fd.currency,
            fd.estimated_hours, fd.due_date, fd.payment_status
     FROM opportunities o
     LEFT JOIN freelance_details fd ON fd.opportunity_id = o.id
     WHERE o.deleted_at IS NULL
     ORDER BY o.applied_at DESC`,
  );
}

/** Clientes distintos para el filtro de la vista Cobros. */
export async function listFreelanceClients(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.select<{ name: string }[]>(
    `SELECT DISTINCT COALESCE(NULLIF(fd.client_name, ''), o.company_name) AS name
     FROM freelance_details fd
     JOIN opportunities o ON o.id = fd.opportunity_id
     WHERE o.deleted_at IS NULL AND name IS NOT NULL AND name != ''
     ORDER BY name COLLATE NOCASE`,
  );
  return rows.map((r) => r.name);
}

/** Monedas presentes en freelance_details. */
export async function listFreelanceCurrencies(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.select<{ currency: string }[]>(
    `SELECT DISTINCT currency FROM freelance_details
     WHERE currency IS NOT NULL AND currency != '' ORDER BY currency`,
  );
  return rows.map((r) => r.currency);
}
