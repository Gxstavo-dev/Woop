import { getDb } from "./client";
import type { Tag, TagWithCount } from "./types";

const TAG_COLORS = [
  "#f59e0b",
  "#10b981",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#ef4444",
  "#14b8a6",
  "#f97316",
];

export function pickTagColor(): string {
  return TAG_COLORS[Math.floor(Math.random() * TAG_COLORS.length)];
}

export async function listTags(): Promise<TagWithCount[]> {
  const db = await getDb();
  return db.select<TagWithCount[]>(
    `SELECT t.*, COUNT(ot.opportunity_id) AS count
     FROM tags t
     LEFT JOIN opportunity_tags ot ON ot.tag_id = t.id
     GROUP BY t.id
     ORDER BY t.name COLLATE NOCASE`,
  );
}

export async function getOpportunityTags(
  opportunityId: string,
): Promise<Tag[]> {
  const db = await getDb();
  return db.select<Tag[]>(
    `SELECT t.* FROM tags t
     JOIN opportunity_tags ot ON ot.tag_id = t.id
     WHERE ot.opportunity_id = ?
     ORDER BY t.name COLLATE NOCASE`,
    [opportunityId],
  );
}

/** Crea la etiqueta si no existe (case-insensitive) y devuelve su id. */
export async function ensureTag(name: string, color?: string): Promise<string> {
  const db = await getDb();
  const trimmed = name.trim();
  const existing = await db.select<Tag[]>(
    "SELECT * FROM tags WHERE name = ? COLLATE NOCASE",
    [trimmed],
  );
  if (existing[0]) return existing[0].id;
  const id = crypto.randomUUID();
  await db.execute(
    "INSERT INTO tags (id, name, color) VALUES (?, ?, ?)",
    [id, trimmed, color ?? pickTagColor()],
  );
  return id;
}

export async function removeTag(id: string): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM tags WHERE id = ?", [id]);
}

/** Todos los vínculos oportunidad↔etiqueta, para filtros en cliente. */
export async function listOpportunityTagLinks(): Promise<
  { opportunity_id: string; tag_id: string }[]
> {
  const db = await getDb();
  return db.select("SELECT opportunity_id, tag_id FROM opportunity_tags");
}

export async function setOpportunityTags(
  opportunityId: string,
  tagIds: string[],
): Promise<void> {
  const db = await getDb();
  await db.execute(
    "DELETE FROM opportunity_tags WHERE opportunity_id = ?",
    [opportunityId],
  );
  for (const tagId of tagIds) {
    await db.execute(
      "INSERT OR IGNORE INTO opportunity_tags (opportunity_id, tag_id) VALUES (?, ?)",
      [opportunityId, tagId],
    );
  }
}
