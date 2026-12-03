-- 012_pipeline_status.sql — pipeline de 8 estados + status_changed_at
--
-- SQLite no permite alterar un CHECK: se reconstruyen la tabla
-- opportunities y sus hijas (opportunity_benefits, requirements, events).
--
-- Por qué se reconstruyen también las hijas: sqlx ejecuta las migraciones
-- dentro de una transacción, donde PRAGMA foreign_keys=OFF es un no-op y
-- PRAGMA legacy_alter_table es ignorado. Con foreign_keys=ON, un
-- "ALTER TABLE opportunities RENAME" reescribe las REFERENCES de las hijas
-- al nuevo nombre; si luego se borra la tabla renombrada, el DROP cascada
-- (ON DELETE CASCADE) y borra las filas hijas, dejando referencias rotas.
--
-- Estrategia segura dentro de la transacción:
--   1. Renombrar las 4 tablas a *_old (las hijas quedan apuntando a
--      opportunities_old).
--   2. Crear las 4 tablas nuevas con REFERENCES opportunities(id).
--   3. Copiar datos (padres primero, para respetar las FK con enforcement ON).
--   4. Borrar las *_old y recrear los índices.

DROP INDEX IF EXISTS idx_opportunities_status;
DROP INDEX IF EXISTS idx_opportunities_type;
DROP INDEX IF EXISTS idx_opportunities_applied_at;
DROP INDEX IF EXISTS idx_opportunities_company_name;
DROP INDEX IF EXISTS idx_requirements_opportunity;
DROP INDEX IF EXISTS idx_events_starts_at;
DROP INDEX IF EXISTS idx_events_opportunity;

ALTER TABLE opportunities RENAME TO opportunities_old;
ALTER TABLE opportunity_benefits RENAME TO opportunity_benefits_old;
ALTER TABLE requirements RENAME TO requirements_old;
ALTER TABLE events RENAME TO events_old;

CREATE TABLE opportunities (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('job', 'freelance')),
  company_name TEXT NOT NULL,
  source_url TEXT,
  location TEXT,
  salary_amount REAL,
  salary_currency TEXT NOT NULL DEFAULT 'MXN',
  salary_period TEXT NOT NULL DEFAULT 'weekly'
    CHECK (salary_period IN ('hourly', 'daily', 'weekly', 'biweekly', 'monthly', 'project')),
  status TEXT NOT NULL DEFAULT 'saved'
    CHECK (status IN ('saved', 'applied', 'interview', 'technical_test',
                      'offer', 'hired', 'rejected', 'withdrawn')),
  status_changed_at TEXT,
  applied_at TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE opportunity_benefits (
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  benefit_id TEXT NOT NULL REFERENCES benefits(id) ON DELETE CASCADE,
  PRIMARY KEY (opportunity_id, benefit_id)
);

CREATE TABLE requirements (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  text TEXT NOT NULL,
  UNIQUE (opportunity_id, position)
);

CREATE TABLE events (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT,
  location TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT INTO opportunities
  (id, type, company_name, source_url, location, salary_amount,
   salary_currency, salary_period, status, status_changed_at,
   applied_at, notes, created_at, updated_at)
SELECT
  id, type, company_name, source_url, location, salary_amount,
  salary_currency, salary_period,
  CASE status WHEN 'pending' THEN 'applied' ELSE status END,
  updated_at,
  applied_at, notes, created_at, updated_at
FROM opportunities_old;

INSERT INTO opportunity_benefits
  SELECT * FROM opportunity_benefits_old;
INSERT INTO requirements
  SELECT * FROM requirements_old;
INSERT INTO events
  SELECT * FROM events_old;

DROP TABLE opportunity_benefits_old;
DROP TABLE requirements_old;
DROP TABLE events_old;
DROP TABLE opportunities_old;

CREATE INDEX idx_opportunities_status ON opportunities(status);
CREATE INDEX idx_opportunities_type ON opportunities(type);
CREATE INDEX idx_opportunities_applied_at ON opportunities(applied_at);
CREATE INDEX idx_opportunities_company_name ON opportunities(company_name);
CREATE INDEX idx_requirements_opportunity ON requirements(opportunity_id);
CREATE INDEX idx_events_starts_at ON events(starts_at);
CREATE INDEX idx_events_opportunity ON events(opportunity_id);
