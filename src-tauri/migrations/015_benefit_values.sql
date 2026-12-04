-- Tarea 5: valores mensuales estimados por beneficio (comparador).
CREATE TABLE IF NOT EXISTS benefit_values (
  benefit_id TEXT PRIMARY KEY REFERENCES benefits(id) ON DELETE CASCADE,
  monthly_value REAL NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
