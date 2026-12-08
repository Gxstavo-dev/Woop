import { getDb } from "./client";
import type { Settings } from "./types";

export const SETTINGS_KEYS = [
  "currency",
  "theme",
  "salaryPeriod",
  "firstDayOfWeek",
  "dateFormat",
  "locale",
  "reminderMinutes",
  "userName",
  "avatar",
  "showEventTime",
  "accentColor",
  "colorTheme",
  "disabledPlugins",
  "followUpEnabled",
  "followUpDays",
  "followUpStatuses",
  "followUpTemplates",
  "closeToTray",
  "quickCaptureShortcut",
  "weeklyGoal",
  "weeklyGoalNotify",
  "backupDir",
  "backupFrequency",
  "backupKeep",
  "backupEncrypt",
  "lastBackupAt",
  "trashDays",
  "autoUpdate",
] as const;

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
  accentColor: "",
  colorTheme: "",
  disabledPlugins: "",
  followUpEnabled: true,
  followUpDays: "7",
  followUpStatuses: "applied,interview,technical_test",
  followUpTemplates: JSON.stringify([
    "Hola {{nombre}}, gracias por el proceso en {{empresa}} para {{puesto}}. Sigo interesado/a y quería saber si hay novedades. ¿Puedo ayudarte en algo más?",
    "Hi {{nombre}}, following up on the {{puesto}} role at {{empresa}} — still very interested. Any updates on next steps?",
  ]),
  closeToTray: false,
  quickCaptureShortcut: "Ctrl+Shift+W",
  weeklyGoal: "5",
  weeklyGoalNotify: false,
  backupDir: "",
  backupFrequency: "off",
  backupKeep: "10",
  backupEncrypt: false,
  lastBackupAt: "",
  trashDays: "30",
  autoUpdate: true,
};

function parseSetting<K extends keyof Settings>(key: K, raw: string): Settings[K] {
  if (key === "firstDayOfWeek") return (raw === "1" ? "1" : "0") as Settings[K];
  if (key === "dateFormat") return (raw === "short" ? "short" : "long") as Settings[K];
  if (key === "theme")
    return (["light", "dark", "system"].includes(raw) ? raw : "system") as Settings[K];
  if (key === "reminderMinutes")
    return (["0", "10", "30", "60"].includes(raw) ? raw : "30") as Settings[K];
  if (key === "showEventTime") return (raw !== "false") as Settings[K];
  if (key === "autoUpdate") return (raw !== "false") as Settings[K];
  if (key === "followUpEnabled" || key === "closeToTray" || key === "weeklyGoalNotify" || key === "backupEncrypt")
    return (raw !== "false") as Settings[K];
  if (key === "weeklyGoal") {
    const n = parseInt(raw, 10);
    return (Number.isFinite(n) && n >= 1 && n <= 100 ? String(n) : "5") as Settings[K];
  }
  if (key === "followUpDays") {
    const n = parseInt(raw, 10);
    return (Number.isFinite(n) && n >= 1 && n <= 365 ? String(n) : "7") as Settings[K];
  }
  if (key === "followUpStatuses") {
    const valid = new Set([
      "saved", "applied", "interview", "technical_test", "offer", "hired", "rejected", "withdrawn",
    ]);
    const list = raw.split(",").map((s) => s.trim()).filter((s) => valid.has(s));
    return (list.length ? list.join(",") : "applied,interview,technical_test") as Settings[K];
  }
  if (key === "followUpTemplates") {
    try {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.every((x) => typeof x === "string"))
        return raw as Settings[K];
    } catch { /* cae al default */ }
    return DEFAULTS.followUpTemplates as Settings[K];
  }
  if (key === "quickCaptureShortcut") {
    return (raw.trim() || "Ctrl+Shift+W") as Settings[K];
  }
  if (key === "backupFrequency")
    return (["off", "onclose", "daily", "weekly"].includes(raw)
      ? raw
      : "off") as Settings[K];
  if (key === "backupKeep") {
    const n = parseInt(raw, 10);
    return (Number.isFinite(n) && n >= 1 && n <= 100 ? String(n) : "10") as Settings[K];
  }
  if (key === "backupEncrypt")
    return (raw === "true") as Settings[K];
  if (key === "trashDays") {
    const n = parseInt(raw, 10);
    return (Number.isFinite(n) && n >= 1 && n <= 365 ? String(n) : "30") as Settings[K];
  }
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
    accentColor: get("accentColor"),
    colorTheme: get("colorTheme"),
    disabledPlugins: get("disabledPlugins"),
    followUpEnabled: get("followUpEnabled"),
    followUpDays: get("followUpDays"),
    followUpStatuses: get("followUpStatuses"),
    followUpTemplates: get("followUpTemplates"),
    closeToTray: get("closeToTray"),
    quickCaptureShortcut: get("quickCaptureShortcut"),
    weeklyGoal: get("weeklyGoal"),
    weeklyGoalNotify: get("weeklyGoalNotify"),
    backupDir: get("backupDir"),
    backupFrequency: get("backupFrequency"),
    backupKeep: get("backupKeep"),
    backupEncrypt: get("backupEncrypt"),
    lastBackupAt: get("lastBackupAt"),
    trashDays: get("trashDays"),
    autoUpdate: get("autoUpdate"),
  };
}
