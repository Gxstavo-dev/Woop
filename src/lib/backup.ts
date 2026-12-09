// Respaldo automático a carpeta del usuario + woop-eventos.ics externo.
// woop solo escribe archivos; la sincronización la hace la app del usuario
// (Dropbox, Syncthing, etc.). Cifrado opcional AES-GCM con PBKDF2 (WebCrypto);
// la contraseña nunca se guarda.

import { invoke } from "@tauri-apps/api/core";
import { exportAllData, getAllSettings, listRawEvents, setSetting, type ExportPayload } from "../db";
import { translate } from "../i18n/useT";
import { buildICalendar, type IcsEventInput } from "./ics";

export const BACKUP_PREFIX = "woop-backup-";
export const ICS_NAME = "woop-eventos.ics";
const DAY_MS = 86_400_000;

/** Nombre de archivo: woop-backup-AAAA-MM-DD-HHmm.json(.enc) */
export function backupFileName(d: Date, encrypted = false): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${BACKUP_PREFIX}${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json${encrypted ? ".enc" : ""}`;
}

export type BackupFrequency = "off" | "onclose" | "daily" | "weekly";

/** ¿Toca respaldo automático? daily = ≥24 h; weekly = ≥7 días desde el último. */
export function shouldRunBackup(
  lastBackupAt: string,
  frequency: BackupFrequency,
  now: Date,
): boolean {
  if (frequency !== "daily" && frequency !== "weekly") return false;
  if (!lastBackupAt) return true;
  const last = new Date(lastBackupAt).getTime();
  if (Number.isNaN(last)) return true;
  const elapsed = now.getTime() - last;
  return frequency === "daily" ? elapsed >= DAY_MS : elapsed >= 7 * DAY_MS;
}

// --- Cifrado AES-GCM + PBKDF2 (WebCrypto) ---

const te = new TextEncoder();

function b64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}
function unb64(s: string): Uint8Array {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export interface EncryptedBackup {
  woop_backup: 1;
  enc: "AES-GCM";
  kdf: "PBKDF2-SHA256";
  iter: number;
  salt: string;
  iv: string;
  data: string;
}

export function isEncryptedBackup(raw: string): boolean {
  try {
    const j = JSON.parse(raw);
    return j?.woop_backup === 1 && j?.enc === "AES-GCM";
  } catch {
    return false;
  }
}

async function deriveKey(password: string, salt: Uint8Array, iter: number) {
  const base = await crypto.subtle.importKey(
    "raw",
    te.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: salt as BufferSource, iterations: iter, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptBackup(payload: ExportPayload, password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const iter = 210_000;
  const key = await deriveKey(password, salt, iter);
  const plain = te.encode(JSON.stringify(payload));
  const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv as BufferSource }, key, plain);
  const env: EncryptedBackup = {
    woop_backup: 1,
    enc: "AES-GCM",
    kdf: "PBKDF2-SHA256",
    iter,
    salt: b64(salt),
    iv: b64(iv),
    data: b64(cipher),
  };
  return JSON.stringify(env);
}

export async function decryptBackup(raw: string, password: string): Promise<ExportPayload> {
  const env = JSON.parse(raw) as EncryptedBackup;
  if (env.woop_backup !== 1 || env.enc !== "AES-GCM") {
    throw new Error(translate("backup.errUnknownFormat"));
  }
  const key = await deriveKey(password, unb64(env.salt), env.iter);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: unb64(env.iv) as BufferSource },
    key,
    unb64(env.data) as BufferSource,
  );
  return JSON.parse(new TextDecoder().decode(plain)) as ExportPayload;
}

// --- Escritura/rotación vía comandos Rust ---

async function writeBackupFile(dir: string, name: string, contents: string) {
  await invoke("backup_write_file", { dir, name, contents });
}

async function listBackups(dir: string): Promise<string[]> {
  return invoke<string[]>("backup_list_files", { dir, prefix: BACKUP_PREFIX });
}

async function deleteBackupFile(dir: string, name: string) {
  await invoke("backup_delete_file", { dir, name });
}

/** Ejecuta un respaldo: exporta, (opcional cifra), escribe y rota. */
export async function runBackup(opts?: {
  encrypt?: boolean;
  password?: string;
  frequency?: BackupFrequency;
}): Promise<{ file: string; encrypted: boolean }> {
  const settings = await getAllSettings();
  const dir = settings.backupDir;
  if (!dir) throw new Error(translate("backup.errNoFolder"));
  const keep = Math.max(1, parseInt(settings.backupKeep, 10) || 10);

  const payload = await exportAllData();
  const encrypted = opts?.encrypt === true && !!opts.password;
  const contents = encrypted
    ? await encryptBackup(payload, opts.password!)
    : JSON.stringify(payload);
  const name = backupFileName(new Date(), encrypted);
  await writeBackupFile(dir, name, contents);

  // Rotación: conserva los `keep` más recientes (los nombres ordenan por fecha).
  const all = await listBackups(dir);
  const excess = all.slice(0, Math.max(0, all.length - keep));
  for (const old of excess) {
    try {
      await deleteBackupFile(dir, old);
    } catch { /* si no se puede borrar, seguimos */ }
  }

  if (opts?.frequency && opts.frequency !== "off") {
    await setSetting("lastBackupAt", new Date().toISOString());
  }
  await syncExternalCalendar(dir);
  return { file: name, encrypted };
}

/** Mantiene woop-eventos.ics actualizado en la carpeta de respaldo. */
export async function syncExternalCalendar(dir?: string): Promise<boolean> {
  const target = dir ?? (await getAllSettings()).backupDir;
  if (!target) return false;
  try {
    const rows = await listRawEvents();
    const reminder = parseInt((await getAllSettings()).reminderMinutes, 10) || 30;
    const events: IcsEventInput[] = rows.map((ev) => ({
      uid: ev.id,
      title: ev.title,
      startsAt: ev.starts_at,
      endsAt: ev.ends_at,
      location: ev.location,
      reminderMinutes: reminder,
      recurrenceRule: ev.recurrence_rule,
      exdates: ev.recurrence_exdates?.split(",").filter(Boolean) ?? [],
    }));
    await writeBackupFile(target, ICS_NAME, buildICalendar(events));
    return true;
  } catch {
    return false;
  }
}

// --- Restauración ---

export interface BackupPreview {
  encrypted: boolean;
  opportunities: number;
  events: number;
  contacts: number;
  payments: number;
  exportedAt?: string;
}

/** Lee un respaldo del disco y devuelve un preview (sin descifrar aún). */
export async function readBackupPreview(path: string): Promise<{
  raw: string;
  preview: BackupPreview;
}> {
  const raw = await invoke<string>("backup_read_file", { path });
  const encrypted = isEncryptedBackup(raw);
  if (!encrypted) {
    const data = JSON.parse(raw) as ExportPayload;
    return {
      raw,
      preview: {
        encrypted: false,
        opportunities: data.opportunities?.length ?? 0,
        events: data.events?.length ?? 0,
        contacts: data.contacts?.length ?? 0,
        payments: data.payments?.length ?? 0,
        exportedAt: data.exportedAt,
      },
    };
  }
  // Cifrado: solo metadatos visibles tras descifrar; el caller pide contraseña.
  return {
    raw,
    preview: { encrypted: true, opportunities: -1, events: -1, contacts: -1, payments: -1 },
  };
}

/** Descifra (si hace falta) y devuelve el payload listo para importAllData. */
export async function loadBackupPayload(raw: string, password?: string): Promise<ExportPayload> {
  if (isEncryptedBackup(raw)) {
    if (!password) throw new Error(translate("backup.errPasswordRequired"));
    return decryptBackup(raw, password);
  }
  return JSON.parse(raw) as ExportPayload;
}
