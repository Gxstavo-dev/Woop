import { invoke } from "@tauri-apps/api/core";
import { appDataDir, join } from "@tauri-apps/api/path";
import { openPath } from "@tauri-apps/plugin-opener";
import { remove } from "@tauri-apps/plugin-fs";
import { getDb } from "./client";
import type { Attachment, AttachmentKind } from "./types";

export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

export async function listAttachments(
  opportunityId: string,
): Promise<Attachment[]> {
  const db = await getDb();
  return db.select<Attachment[]>(
    `SELECT * FROM attachments
     WHERE opportunity_id = ?
     ORDER BY created_at DESC`,
    [opportunityId],
  );
}

interface StoredFile {
  file_path: string;
  original_name: string;
  size_bytes: number;
}

/**
 * Copia el archivo elegido por el usuario a <appData>/attachments/<oppId>/
 * (vía comando Rust, que valida tamaño y nombre) y registra la fila.
 */
export async function addAttachment(input: {
  opportunity_id: string;
  kind?: AttachmentKind;
  label?: string | null;
  src_path: string;
}): Promise<string> {
  const id = crypto.randomUUID();
  const stored = await invoke<StoredFile>("store_attachment", {
    id,
    opportunityId: input.opportunity_id,
    src: input.src_path,
  });
  const db = await getDb();
  await db.execute(
    `INSERT INTO attachments
      (id, opportunity_id, kind, label, file_path, original_name, size_bytes)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.opportunity_id,
      input.kind ?? "other",
      input.label ?? null,
      stored.file_path,
      stored.original_name,
      stored.size_bytes,
    ],
  );
  return id;
}

export async function attachmentAbsolutePath(
  filePath: string,
): Promise<string> {
  const base = await appDataDir();
  return join(base, ...filePath.split("/"));
}

export async function openAttachment(att: Attachment): Promise<void> {
  await openPath(await attachmentAbsolutePath(att.file_path));
}

export async function removeAttachment(att: Attachment): Promise<void> {
  try {
    await remove(await attachmentAbsolutePath(att.file_path));
  } catch {
    // El archivo puede no existir ya; la fila se borra igual.
  }
  const db = await getDb();
  await db.execute("DELETE FROM attachments WHERE id = ?", [att.id]);
}
