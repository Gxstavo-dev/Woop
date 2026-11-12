-- 001_init.sql — esquema inicial de woop

CREATE TABLE IF NOT EXISTS opportunities (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('job', 'freelance')),
  company_name TEXT NOT NULL,
  source_url TEXT,
  location TEXT,
  salary_amount REAL,
  salary_currency TEXT NOT NULL DEFAULT 'MXN',
  salary_period TEXT NOT NULL DEFAULT 'weekly'
    CHECK (salary_period IN ('hourly', 'daily', 'weekly', 'biweekly', 'monthly', 'project')),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'rejected', 'hired')),
  applied_at TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_opportunities_status ON opportunities(status);
CREATE INDEX IF NOT EXISTS idx_opportunities_type ON opportunities(type);
CREATE INDEX IF NOT EXISTS idx_opportunities_applied_at ON opportunities(applied_at);
CREATE INDEX IF NOT EXISTS idx_opportunities_company_name ON opportunities(company_name);

CREATE TABLE IF NOT EXISTS benefits (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE
);

CREATE TABLE IF NOT EXISTS opportunity_benefits (
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  benefit_id TEXT NOT NULL REFERENCES benefits(id) ON DELETE CASCADE,
  PRIMARY KEY (opportunity_id, benefit_id)
);

CREATE TABLE IF NOT EXISTS requirements (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  text TEXT NOT NULL,
  UNIQUE (opportunity_id, position)
);

CREATE INDEX IF NOT EXISTS idx_requirements_opportunity ON requirements(opportunity_id);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT,
  location TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_events_starts_at ON events(starts_at);
CREATE INDEX IF NOT EXISTS idx_events_opportunity ON events(opportunity_id);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('currency', 'MXN'),
  ('salaryPeriod', 'weekly'),
  ('firstDayOfWeek', '0'),
  ('dateFormat', 'long'),
  ('showEventTime', 'true'),
  ('locale', 'es-MX'),
  ('reminderMinutes', '30'),
  ('userName', '');
