import { getDb } from "./client";
import type { Benefit } from "./types";

export async function listBenefits(): Promise<Benefit[]> {
  const db = await getDb();
  return db.select<Benefit[]>("SELECT * FROM benefits ORDER BY name COLLATE NOCASE");
}

export async function upsertBenefitByName(name: string): Promise<string> {
  const db = await getDb();
  const trimmed = name.trim();
  const existing = await db.select<{ id: string }[]>(
    "SELECT id FROM benefits WHERE name = ? COLLATE NOCASE",
    [trimmed],
  );
  if (existing[0]) return existing[0].id;
  const id = crypto.randomUUID();
  await db.execute("INSERT INTO benefits (id, name) VALUES (?, ?)", [id, trimmed]);
  return id;
}

export async function removeBenefit(id: string): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM benefits WHERE id = ?", [id]);
}

export async function countBenefitUsage(benefitId: string): Promise<number> {
  const db = await getDb();
  const rows = await db.select<{ count: number }[]>(
    "SELECT COUNT(*) AS count FROM opportunity_benefits WHERE benefit_id = ?",
    [benefitId],
  );
  return rows[0]?.count ?? 0;
}
