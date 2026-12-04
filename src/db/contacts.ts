import { getDb } from "./client";
import type { Contact } from "./types";

export interface ContactInput {
  opportunity_id: string;
  name: string;
  role?: string | null;
  email?: string | null;
  phone?: string | null;
  linkedin_url?: string | null;
  notes?: string | null;
}

export async function listContacts(
  opportunityId: string,
): Promise<Contact[]> {
  const db = await getDb();
  return db.select<Contact[]>(
    "SELECT * FROM contacts WHERE opportunity_id = ? ORDER BY name COLLATE NOCASE",
    [opportunityId],
  );
}

export async function addContact(input: ContactInput): Promise<string> {
  const db = await getDb();
  const id = crypto.randomUUID();
  await db.execute(
    `INSERT INTO contacts
      (id, opportunity_id, name, role, email, phone, linkedin_url, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.opportunity_id,
      input.name,
      input.role ?? null,
      input.email ?? null,
      input.phone ?? null,
      input.linkedin_url ?? null,
      input.notes ?? null,
    ],
  );
  return id;
}

export async function updateContact(
  id: string,
  input: Partial<Omit<Contact, "id" | "opportunity_id">>,
): Promise<void> {
  const db = await getDb();
  const keys = Object.keys(input).filter(
    (k) => (input as Record<string, unknown>)[k] !== undefined,
  );
  if (keys.length === 0) return;
  const setClause = keys.map((k) => `${k} = ?`).join(", ");
  const values = keys.map((k) => (input as Record<string, unknown>)[k]);
  await db.execute(`UPDATE contacts SET ${setClause} WHERE id = ?`, [
    ...values,
    id,
  ]);
}

export async function removeContact(id: string): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM contacts WHERE id = ?", [id]);
}
