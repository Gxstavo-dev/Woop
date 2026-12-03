import { getDb } from "./client";
import type {
  ActivityDay,
  Benefit,
  Opportunity,
  OpportunityFull,
  OpportunityInput,
  OpportunityUpdate,
  Requirement,
} from "./types";

const now = () => new Date().toISOString();

async function linkBenefit(
  db: Awaited<ReturnType<typeof getDb>>,
  opportunityId: string,
  name: string,
) {
  const id = crypto.randomUUID();
  await db.execute(
    "INSERT INTO benefits (id, name) VALUES (?, ?) ON CONFLICT(name) DO NOTHING",
    [id, name],
  );
  const rows = await db.select<{ id: string }[]>(
    "SELECT id FROM benefits WHERE name = ? COLLATE NOCASE",
    [name],
  );
  if (rows[0]) {
    await db.execute(
      "INSERT OR IGNORE INTO opportunity_benefits (opportunity_id, benefit_id) VALUES (?, ?)",
      [opportunityId, rows[0].id],
    );
  }
}

export async function createOpportunity(input: OpportunityInput): Promise<string> {
  const db = await getDb();
  const id = crypto.randomUUID();
  const appliedAt = input.applied_at ?? now();
  await db.execute(
    `INSERT INTO opportunities
      (id, type, company_name, source_url, location, salary_amount,
       salary_currency, salary_period, status, status_changed_at, applied_at, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.type,
      input.company_name,
      input.source_url ?? null,
      input.location ?? null,
      input.salary_amount ?? null,
      input.salary_currency ?? "MXN",
      input.salary_period ?? "weekly",
      input.status ?? "saved",
      appliedAt,
      appliedAt,
      input.notes ?? null,
    ],
  );
  for (const benefit of input.benefits ?? []) {
    if (benefit.trim()) await linkBenefit(db, id, benefit.trim());
  }
  for (const [i, text] of (input.requirements ?? []).entries()) {
    if (text.trim()) {
      await db.execute(
        "INSERT INTO requirements (id, opportunity_id, position, text) VALUES (?, ?, ?, ?)",
        [crypto.randomUUID(), id, i + 1, text.trim()],
      );
    }
  }
  return id;
}

export async function getOpportunityById(id: string): Promise<OpportunityFull | null> {
  const db = await getDb();
  const rows = await db.select<Opportunity[]>(
    "SELECT * FROM opportunities WHERE id = ?",
    [id],
  );
  const opp = rows[0];
  if (!opp) return null;
  const benefits = await db.select<Benefit[]>(
    `SELECT b.* FROM benefits b
     JOIN opportunity_benefits ob ON ob.benefit_id = b.id
     WHERE ob.opportunity_id = ? ORDER BY b.name COLLATE NOCASE`,
    [id],
  );
  const requirements = await db.select<Requirement[]>(
    "SELECT * FROM requirements WHERE opportunity_id = ? ORDER BY position",
    [id],
  );
  return { ...opp, benefits, requirements };
}

export async function updateOpportunity(input: OpportunityUpdate): Promise<void> {
  const db = await getDb();
  const { id, benefits, requirements, ...fields } = input;
  const keys = Object.keys(fields).filter(
    (k) => (fields as Record<string, unknown>)[k] !== undefined,
  );
  if (keys.length > 0) {
    const statusChanged = keys.includes("status");
    const setClause = keys.map((k) => `${k} = ?`).join(", ");
    const values = keys.map((k) => (fields as Record<string, unknown>)[k]);
    await db.execute(
      `UPDATE opportunities SET ${setClause}${statusChanged ? ", status_changed_at = ?" : ""}, updated_at = ? WHERE id = ?`,
      [...values, ...(statusChanged ? [now()] : []), now(), id],
    );
  }
  if (benefits !== undefined) {
    await db.execute(
      "DELETE FROM opportunity_benefits WHERE opportunity_id = ?",
      [id],
    );
    for (const name of benefits) {
      if (name.trim()) await linkBenefit(db, id, name.trim());
    }
  }
  if (requirements !== undefined) {
    await db.execute("DELETE FROM requirements WHERE opportunity_id = ?", [id]);
    for (const [i, text] of requirements.entries()) {
      if (text.trim()) {
        await db.execute(
          "INSERT INTO requirements (id, opportunity_id, position, text) VALUES (?, ?, ?, ?)",
          [crypto.randomUUID(), id, i + 1, text.trim()],
        );
      }
    }
  }
}

export async function removeOpportunity(id: string): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM opportunities WHERE id = ?", [id]);
}

export async function listOpportunities(filters?: {
  status?: string;
  type?: string;
  limit?: number;
}): Promise<Opportunity[]> {
  const db = await getDb();
  const where: string[] = [];
  const params: unknown[] = [];
  if (filters?.status) {
    where.push("status = ?");
    params.push(filters.status);
  }
  if (filters?.type) {
    where.push("type = ?");
    params.push(filters.type);
  }
  let sql = "SELECT * FROM opportunities";
  if (where.length) sql += ` WHERE ${where.join(" AND ")}`;
  sql += " ORDER BY applied_at DESC";
  if (filters?.limit) sql += ` LIMIT ${Math.floor(filters.limit)}`;
  return db.select<Opportunity[]>(sql, params);
}

export async function searchOpportunities(text: string): Promise<Opportunity[]> {
  const db = await getDb();
  const like = `%${text}%`;
  return db.select<Opportunity[]>(
    `SELECT * FROM opportunities
     WHERE company_name LIKE ? OR location LIKE ? OR source_url LIKE ?
     ORDER BY applied_at DESC LIMIT 50`,
    [like, like, like],
  );
}

export async function countByType(): Promise<{ job: number; freelance: number }> {
  const db = await getDb();
  const rows = await db.select<{ type: string; count: number }[]>(
    "SELECT type, COUNT(*) AS count FROM opportunities GROUP BY type",
  );
  const counts = { job: 0, freelance: 0 };
  for (const r of rows) {
    if (r.type === "job" || r.type === "freelance") counts[r.type] = r.count;
  }
  return counts;
}

export async function activityByDay(
  year: number,
  month: number,
): Promise<ActivityDay[]> {
  const db = await getDb();
  const m = String(month + 1).padStart(2, "0");
  return db.select<ActivityDay[]>(
    `SELECT CAST(strftime('%d', applied_at) AS INTEGER) AS day, COUNT(*) AS count
     FROM opportunities
     WHERE strftime('%Y', applied_at) = ? AND strftime('%m', applied_at) = ?
     GROUP BY day`,
    [String(year), m],
  );
}
