-- 013_opportunity_enrichment.sql — historial, contactos, adjuntos,
-- etiquetas y favoritos por oportunidad.
--
-- is_favorite se agrega con ALTER TABLE (no requiere reconstruir la tabla).
-- El resto son tablas nuevas con FK ON DELETE CASCADE.

ALTER TABLE opportunities
  ADD COLUMN is_favorite INTEGER NOT NULL DEFAULT 0;

CREATE TABLE opportunity_activity (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  kind TEXT NOT NULL
    CHECK (kind IN ('note', 'call', 'email', 'interview', 'status_change', 'other')),
  body TEXT NOT NULL DEFAULT '',
  meta TEXT,
  occurred_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX idx_activity_opportunity
  ON opportunity_activity(opportunity_id, occurred_at DESC);

CREATE TABLE contacts (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT,
  email TEXT,
  phone TEXT,
  linkedin_url TEXT,
  notes TEXT
);

CREATE INDEX idx_contacts_opportunity ON contacts(opportunity_id);

CREATE TABLE attachments (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'other'
    CHECK (kind IN ('cv', 'cover_letter', 'other')),
  label TEXT,
  file_path TEXT NOT NULL,
  original_name TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX idx_attachments_opportunity ON attachments(opportunity_id);

CREATE TABLE tags (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  color TEXT
);

CREATE TABLE opportunity_tags (
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (opportunity_id, tag_id)
);

CREATE INDEX idx_opportunity_tags_tag ON opportunity_tags(tag_id);
