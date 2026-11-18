import { getDb } from "./client";
import type { Settings } from "./types";

const DEFAULTS: Settings = {
  currency: "MXN",
  theme: "system",
  salaryPeriod: "weekly",
  firstDayOfWeek: "0",
  dateFormat: "long",
  locale: "es-MX",
  reminderMinutes: "30",
  userName: "",
  avatar: "",
  showEventTime: true,
  backgroundImage: "",
  backgroundOpacity: 100,
  backgroundBlur: 0,
  accentColor: "",
  colorTheme: "",
};

function parseSetting<K extends keyof Settings>(key: K, raw: string): Settings[K] {
  if (key === "firstDayOfWeek") return (raw === "1" ? "1" : "0") as Settings[K];
  if (key === "dateFormat") return (raw === "short" ? "short" : "long") as Settings[K];
  if (key === "theme")
    return (["light", "dark", "system"].includes(raw) ? raw : "system") as Settings[K];
  if (key === "reminderMinutes")
    return (["0", "10", "30", "60"].includes(raw) ? raw : "30") as Settings[K];
  if (key === "showEventTime") return (raw !== "false") as Settings[K];
  if (key === "backgroundOpacity")
    return Math.min(100, Math.max(10, parseInt(raw, 10) || 100)) as Settings[K];
  if (key === "backgroundBlur")
    return Math.min(40, Math.max(0, parseInt(raw, 10) || 0)) as Settings[K];
  if (key === "accentColor")
    return (/^#[0-9a-fA-F]{6}$/.test(raw) ? raw : "") as Settings[K];
  return raw as Settings[K];
}

export async function getSetting<K extends keyof Settings>(
  key: K,
): Promise<Settings[K]> {
  const db = await getDb();
  const rows = await db.select<{ value: string }[]>(
    "SELECT value FROM settings WHERE key = ?",
    [key],
  );
  if (!rows[0]) return DEFAULTS[key];
  return parseSetting(key, rows[0].value);
}

export async function setSetting<K extends keyof Settings>(
  key: K,
  value: Settings[K],
): Promise<void> {
  const db = await getDb();
  await db.execute(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    [key, String(value)],
  );
}

export async function getAllSettings(): Promise<Settings> {
  const db = await getDb();
  const rows = await db.select<{ key: string; value: string }[]>(
    "SELECT key, value FROM settings",
  );
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const get = <K extends keyof Settings>(key: K): Settings[K] => {
    const raw = map.get(key);
    if (raw === undefined) return DEFAULTS[key];
    return parseSetting(key, raw);
  };
  return {
    currency: get("currency"),
    theme: get("theme"),
    salaryPeriod: get("salaryPeriod"),
    firstDayOfWeek: get("firstDayOfWeek"),
    dateFormat: get("dateFormat"),
    locale: get("locale"),
    reminderMinutes: get("reminderMinutes"),
    userName: get("userName"),
    avatar: get("avatar"),
    showEventTime: get("showEventTime"),
    backgroundImage: get("backgroundImage"),
    backgroundOpacity: get("backgroundOpacity"),
    backgroundBlur: get("backgroundBlur"),
    accentColor: get("accentColor"),
    colorTheme: get("colorTheme"),
  };
}
