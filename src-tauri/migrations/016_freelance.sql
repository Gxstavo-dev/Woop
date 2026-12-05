-- Tarea 6: campos específicos de freelance (1:1 con opportunities).
CREATE TABLE IF NOT EXISTS freelance_details (
  opportunity_id TEXT PRIMARY KEY REFERENCES opportunities(id) ON DELETE CASCADE,
  client_name TEXT,
  rate_type TEXT CHECK (rate_type IN ('hourly', 'fixed')),
  rate_amount REAL,
  currency TEXT NOT NULL DEFAULT 'MXN',
  estimated_hours REAL,
  due_date TEXT,
  payment_status TEXT NOT NULL DEFAULT 'unpaid'
    CHECK (payment_status IN ('unpaid', 'invoiced', 'partial', 'paid')),
  paid_amount REAL NOT NULL DEFAULT 0,
  invoiced_at TEXT,
  paid_at TEXT,
  payment_notes TEXT
);

-- Cobros parciales; paid_amount de freelance_details se deriva de aquí.
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  amount REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'MXN',
  paid_at TEXT NOT NULL,
  note TEXT
);
CREATE INDEX IF NOT EXISTS idx_payments_opp ON payments(opportunity_id);
