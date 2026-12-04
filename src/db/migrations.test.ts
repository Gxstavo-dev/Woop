import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const MIGRATIONS_DIR = join(__dirname, "../../src-tauri/migrations");

function migrationFiles(): string[] {
  return readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();
}

function applyMigration(db: DatabaseSync, file: string) {
  db.exec(readFileSync(join(MIGRATIONS_DIR, file), "utf8"));
}

describe("migración 012_pipeline_status", () => {
  it("mapea estados legacy sin pérdida y crea status_changed_at", () => {
    // foreign_keys=ON reproduce las condiciones de sqlx (que ejecuta las
    // migraciones dentro de una transacción, donde PRAGMA foreign_keys=OFF
    // es un no-op). Con FK activas, un RENAME reescribe las REFERENCES de
    // las tablas hijas — la migración debe reconstruirlas también.
    const db = new DatabaseSync(":memory:");
    db.exec("PRAGMA foreign_keys=ON");
    const files = migrationFiles();
    const idx012 = files.findIndex((f) => f.startsWith("012_"));
    expect(idx012).toBeGreaterThan(0);

    // Aplica todo hasta la migración anterior y siembra estados legacy
    // con filas hijas (requisito, beneficio, evento).
    for (const f of files.slice(0, idx012)) applyMigration(db, f);
    const ins = db.prepare(
      `INSERT INTO opportunities
        (id, type, company_name, salary_currency, salary_period, status, applied_at, created_at, updated_at)
       VALUES (?, 'job', ?, 'MXN', 'monthly', ?, ?, ?, ?)`,
    );
    const now = "2026-01-01T00:00:00.000Z";
    ins.run("o1", "Pending Co", "pending", now, now, now);
    ins.run("o2", "Hired Co", "hired", now, now, now);
    ins.run("o3", "Rejected Co", "rejected", now, now, now);
    db.prepare(
      `INSERT INTO requirements (id, opportunity_id, position, text)
       VALUES ('r1', 'o1', 0, 'TypeScript')`,
    ).run();
    db.prepare(
      `INSERT INTO benefits (id, name) VALUES ('b1', 'Remote')`,
    ).run();
    db.prepare(
      `INSERT INTO opportunity_benefits (opportunity_id, benefit_id)
       VALUES ('o1', 'b1')`,
    ).run();
    db.prepare(
      `INSERT INTO events (id, opportunity_id, title, starts_at)
       VALUES ('e1', 'o1', 'Interview', ?)`,
    ).run(now);

    applyMigration(db, files[idx012]);

    const rows = db
      .prepare("SELECT id, status, status_changed_at FROM opportunities ORDER BY id")
      .all() as { id: string; status: string; status_changed_at: string }[];
    expect(rows.map((r) => [r.id, r.status])).toEqual([
      ["o1", "applied"],
      ["o2", "hired"],
      ["o3", "rejected"],
    ]);
    for (const r of rows) expect(r.status_changed_at).toBe(now);

    // Las tablas hijas conservan sus filas y apuntan a "opportunities".
    expect(
      (db.prepare("SELECT COUNT(*) AS c FROM requirements").get() as { c: number }).c,
    ).toBe(1);
    expect(
      (db.prepare("SELECT COUNT(*) AS c FROM opportunity_benefits").get() as { c: number }).c,
    ).toBe(1);
    expect(
      (db.prepare("SELECT COUNT(*) AS c FROM events").get() as { c: number }).c,
    ).toBe(1);
    const fkTargets = db
      .prepare(
        `SELECT name, sql FROM sqlite_master
         WHERE type = 'table' AND name IN
           ('opportunity_benefits', 'requirements', 'events')`,
      )
      .all() as { name: string; sql: string }[];
    for (const t of fkTargets) {
      expect(t.sql).toContain('REFERENCES opportunities(id)');
      expect(t.sql).not.toContain("opportunities_old");
      expect(t.sql).not.toContain("opportunities_legacy");
    }
    expect(
      db.prepare("PRAGMA foreign_key_check").all(),
    ).toEqual([]);

    // El CHECK nuevo rechaza estados fuera del pipeline.
    expect(() =>
      ins.run("o4", "Bad Co", "pending", now, now, now),
    ).toThrow();
    db.close();
  });
});

describe("migración 013_opportunity_enrichment", () => {
  it("crea tablas de enriquecimiento con FK cascade y defaults", () => {
    const db = new DatabaseSync(":memory:");
    db.exec("PRAGMA foreign_keys=ON");
    const files = migrationFiles();
    for (const f of files) applyMigration(db, f);

    const now = "2026-01-01T00:00:00.000Z";
    db.prepare(
      `INSERT INTO opportunities
        (id, type, company_name, salary_currency, salary_period, status, applied_at, created_at, updated_at)
       VALUES ('o1', 'job', 'Acme', 'MXN', 'monthly', 'applied', ?, ?, ?)`,
    ).run(now, now, now);

    // is_favorite por defecto 0
    expect(
      (db.prepare("SELECT is_favorite FROM opportunities WHERE id='o1'").get() as {
        is_favorite: number;
      }).is_favorite,
    ).toBe(0);

    db.prepare(
      `INSERT INTO opportunity_activity (id, opportunity_id, kind, body, occurred_at)
       VALUES ('a1', 'o1', 'note', 'Llamé', ?)`,
    ).run(now);
    db.prepare(
      `INSERT INTO contacts (id, opportunity_id, name) VALUES ('c1', 'o1', 'Ana')`,
    ).run();
    db.prepare(
      `INSERT INTO attachments (id, opportunity_id, file_path, original_name, size_bytes)
       VALUES ('at1', 'o1', 'attachments/o1/x.pdf', 'cv.pdf', 100)`,
    ).run();
    db.prepare("INSERT INTO tags (id, name, color) VALUES ('t1', 'Remoto', '#fff')").run();
    db.prepare(
      "INSERT INTO opportunity_tags (opportunity_id, tag_id) VALUES ('o1', 't1')",
    ).run();

    // CHECK de kind rechaza valores inválidos
    expect(() =>
      db
        .prepare(
          `INSERT INTO opportunity_activity (id, opportunity_id, kind, occurred_at)
           VALUES ('a2', 'o1', 'bogus', ?)`,
        )
        .run(now),
    ).toThrow();

    // CASCADE: borrar la oportunidad elimina todo lo enriquecido
    db.prepare("DELETE FROM opportunities WHERE id = 'o1'").run();
    for (const t of [
      "opportunity_activity",
      "contacts",
      "attachments",
      "opportunity_tags",
    ]) {
      expect(
        (db.prepare(`SELECT COUNT(*) AS c FROM ${t}`).get() as { c: number }).c,
      ).toBe(0);
    }
    // tags es global: sobrevive
    expect(
      (db.prepare("SELECT COUNT(*) AS c FROM tags").get() as { c: number }).c,
    ).toBe(1);

    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    db.close();
  });
});
