-- 014_events_notifications.sql — Tarea 3
-- Notificaciones, seguimiento automático, eventos recurrentes.

ALTER TABLE events ADD COLUMN recurrence_rule TEXT;
ALTER TABLE events ADD COLUMN recurrence_exdates TEXT;
ALTER TABLE events ADD COLUMN recurrence_parent_id TEXT;

ALTER TABLE opportunities ADD COLUMN follow_up_snoozed_until TEXT;

-- Una fila por ocurrencia notificada (en no recurrentes occurrence_start = starts_at).
CREATE TABLE IF NOT EXISTS event_notifications (
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  occurrence_start TEXT NOT NULL,
  notified_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (event_id, occurrence_start)
);

CREATE INDEX IF NOT EXISTS idx_events_recurrence ON events(recurrence_rule);
CREATE INDEX IF NOT EXISTS idx_events_parent ON events(recurrence_parent_id);
CREATE INDEX IF NOT EXISTS idx_opp_followup_snooze ON opportunities(follow_up_snoozed_until);
