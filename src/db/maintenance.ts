import { getDb } from "./client";
import { SETTINGS_KEYS } from "./settings";
import { normalizeLegacyStatus } from "../domain/status";

const VALID_SETTING_KEYS = new Set<string>(SETTINGS_KEYS);

export interface ExportPayload {
  /** 2 = incluye historial, contactos, adjuntos (metadatos), etiquetas. */
  version: number;
  exportedAt: string;
  opportunities: unknown[];
  benefits: { id: string; name: string }[];
  opportunity_benefits: { opportunity_id: string; benefit_id: string }[];
  requirements: unknown[];
  events: unknown[];
  opportunity_activity?: unknown[];
  contacts?: unknown[];
  /** Solo metadatos: los archivos NO viajan en el backup. */
  attachments?: unknown[];
  tags?: unknown[];
  opportunity_tags?: unknown[];
  /** Estado de notificaciones por ocurrencia (opcional en backups viejos). */
  event_notifications?: unknown[];
  /** Valores mensuales estimados por beneficio (comparador). */
  benefit_values?: unknown[];
  /** Detalles freelance 1:1 y cobros parciales (migración 016). */
  freelance_details?: unknown[];
  payments?: unknown[];
  settings: Record<string, string>;
}

export async function exportAllData(): Promise<ExportPayload> {
  const db = await getDb();
  const [
    opportunities,
    benefits,
    opportunity_benefits,
    requirements,
    events,
    opportunity_activity,
    contacts,
    attachments,
    tags,
    opportunity_tags,
    settings,
    event_notifications,
    benefit_values,
    freelance_details,
    payments,
  ] = await Promise.all([
    db.select<Record<string, unknown>[]>("SELECT * FROM opportunities"),
    db.select<{ id: string; name: string }[]>("SELECT * FROM benefits"),
    db.select<{ opportunity_id: string; benefit_id: string }[]>(
      "SELECT * FROM opportunity_benefits",
    ),
    db.select<Record<string, unknown>[]>("SELECT * FROM requirements"),
    db.select<Record<string, unknown>[]>("SELECT * FROM events"),
    db.select<Record<string, unknown>[]>("SELECT * FROM opportunity_activity"),
    db.select<Record<string, unknown>[]>("SELECT * FROM contacts"),
    db.select<Record<string, unknown>[]>("SELECT * FROM attachments"),
    db.select<Record<string, unknown>[]>("SELECT * FROM tags"),
    db.select<Record<string, unknown>[]>("SELECT * FROM opportunity_tags"),
    db.select<{ key: string; value: string }[]>(
      "SELECT key, value FROM settings",
    ),
    db.select<Record<string, unknown>[]>("SELECT * FROM event_notifications"),
    db.select<Record<string, unknown>[]>("SELECT * FROM benefit_values"),
    db.select<Record<string, unknown>[]>("SELECT * FROM freelance_details"),
    db.select<Record<string, unknown>[]>("SELECT * FROM payments"),
  ]);
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    opportunities,
    benefits,
    opportunity_benefits,
    requirements,
    events,
    opportunity_activity,
    contacts,
    attachments,
    tags,
    opportunity_tags,
    event_notifications,
    benefit_values,
    freelance_details,
    payments,
    settings: Object.fromEntries(
      (settings as { key: string; value: string }[])
        .filter((r) => VALID_SETTING_KEYS.has(r.key))
        .map((r) => [r.key, r.value]),
    ),
  };
}

/** Columnas fijas del CSV (orden estable para import/export simétrico). */
export const CSV_COLUMNS = [
  "id",
  "type",
  "company_name",
  "source_url",
  "location",
  "salary_amount",
  "salary_currency",
  "salary_period",
  "status",
  "applied_at",
  "notes",
  "client_name",
  "rate_type",
  "rate_amount",
  "currency",
  "estimated_hours",
  "due_date",
  "payment_status",
] as const;

export function opportunitiesToCsv(
  opportunities: unknown[],
  headers?: string[],
): string {
  const rows = opportunities as Record<string, unknown>[];
  const head = headers ?? [...CSV_COLUMNS];
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const body = rows.map((r) =>
    CSV_COLUMNS.map((c) => esc(r[c])).join(","),
  );
  return "\uFEFF" + [head.join(","), ...body].join("\r\n") + "\r\n";
}

export interface ImportSummary {
  opportunities: number;
  benefits: number;
  events: number;
  settings: number;
  /** Adjuntos que viajan solo como metadatos (sin el archivo). */
  attachments: number;
}

export function validateImport(data: unknown): ImportSummary | null {
  if (typeof data !== "object" || data === null) return null;
  const d = data as Record<string, unknown>;
  if (!Array.isArray(d.opportunities)) return null;
  return {
    opportunities: d.opportunities.length,
    benefits: Array.isArray(d.benefits) ? d.benefits.length : 0,
    events: Array.isArray(d.events) ? d.events.length : 0,
    settings:
      typeof d.settings === "object" && d.settings !== null
        ? Object.keys(d.settings as object).length
        : 0,
    attachments: Array.isArray(d.attachments) ? d.attachments.length : 0,
  };
}

export async function importAllData(data: ExportPayload): Promise<void> {
  const db = await getDb();
  const ins = async (table: string, rows: Record<string, unknown>[]) => {
    for (const r of rows) {
      const cols = Object.keys(r);
      await db.execute(
        `INSERT OR REPLACE INTO ${table} (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`,
        cols.map((c) => r[c]),
      );
    }
  };
  await ins("benefits", (data.benefits ?? []) as Record<string, unknown>[]);
  await ins("tags", (data.tags ?? []) as Record<string, unknown>[]);
  // Backups viejos pueden traer status 'pending' (o valores ya inexistentes):
  // se normalizan al pipeline actual y se rellena status_changed_at si falta.
  const opportunities = ((data.opportunities ?? []) as Record<string, unknown>[]).map(
    (r) => ({
      ...r,
      status: normalizeLegacyStatus(r.status),
      status_changed_at:
        typeof r.status_changed_at === "string" && r.status_changed_at
          ? r.status_changed_at
          : (r.updated_at ?? r.applied_at ?? r.created_at ?? null),
      // JSON no tiene INTEGER: booleanos se normalizan a 0/1.
      ...(r.is_favorite !== undefined
        ? { is_favorite: r.is_favorite ? 1 : 0 }
        : {}),
    }),
  );
  await ins("opportunities", opportunities);
  await ins(
    "opportunity_benefits",
    (data.opportunity_benefits ?? []) as Record<string, unknown>[],
  );
  await ins("requirements", (data.requirements ?? []) as Record<string, unknown>[]);
  await ins("events", (data.events ?? []) as Record<string, unknown>[]);
  await ins(
    "opportunity_activity",
    (data.opportunity_activity ?? []) as Record<string, unknown>[],
  );
  await ins("contacts", (data.contacts ?? []) as Record<string, unknown>[]);
  await ins(
    "attachments",
    (data.attachments ?? []) as Record<string, unknown>[],
  );
  await ins(
    "opportunity_tags",
    (data.opportunity_tags ?? []) as Record<string, unknown>[],
  );
  await ins(
    "event_notifications",
    (data.event_notifications ?? []) as Record<string, unknown>[],
  );
  await ins(
    "benefit_values",
    (data.benefit_values ?? []) as Record<string, unknown>[],
  );
  await ins(
    "freelance_details",
    (data.freelance_details ?? []) as Record<string, unknown>[],
  );
  await ins("payments", (data.payments ?? []) as Record<string, unknown>[]);
  const settingsRows = Object.entries(data.settings ?? {})
    .filter(([key]) => VALID_SETTING_KEYS.has(key))
    .map(([key, value]) => ({
      key,
      value: String(value),
    }));
  await ins("settings", settingsRows);
}

export async function clearAllData(): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM opportunity_activity");
  await db.execute("DELETE FROM contacts");
  await db.execute("DELETE FROM attachments");
  await db.execute("DELETE FROM opportunity_tags");
  await db.execute("DELETE FROM opportunity_benefits");
  await db.execute("DELETE FROM requirements");
  await db.execute("DELETE FROM events");
  await db.execute("DELETE FROM event_notifications");
  await db.execute("DELETE FROM benefit_values");
  await db.execute("DELETE FROM payments");
  await db.execute("DELETE FROM freelance_details");
  await db.execute("DELETE FROM opportunities");
  await db.execute("DELETE FROM benefits");
  await db.execute("DELETE FROM tags");
}
