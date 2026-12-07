-- Papelera: borrado suave de oportunidades y eventos.
ALTER TABLE opportunities ADD COLUMN deleted_at TEXT;
ALTER TABLE events ADD COLUMN deleted_at TEXT;
