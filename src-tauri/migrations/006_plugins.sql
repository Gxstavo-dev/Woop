INSERT OR IGNORE INTO settings (key, value) VALUES
  ('disabledPlugins', '');

DELETE FROM settings
WHERE key IN ('backgroundImage', 'backgroundOpacity', 'backgroundBlur');
