import { useCallback, useEffect, useState } from "react";
import { FileText, FolderOpen, Paperclip, Trash2 } from "lucide-react";
import { open } from "@tauri-apps/plugin-dialog";
import {
  addAttachment,
  listAttachments,
  openAttachment,
  removeAttachment,
  type Attachment,
  type AttachmentKind,
} from "../../db";
import { useT, useLocale } from "../../i18n/useT";
import DropdownSelect from "../fields/DropdownSelect";

const KINDS: AttachmentKind[] = ["cv", "cover_letter", "other"];

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function AttachmentsTab({
  opportunityId,
}: {
  opportunityId: string;
}) {
  const t = useT();
  const locale = useLocale();
  const [items, setItems] = useState<Attachment[]>([]);
  const [kind, setKind] = useState<AttachmentKind>("other");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setItems(await listAttachments(opportunityId));
  }, [opportunityId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const pickAndStore = async () => {
    if (busy) return;
    setError(null);
    const selected = await open({
      multiple: false,
      directory: false,
    });
    if (!selected || Array.isArray(selected)) return;
    setBusy(true);
    try {
      await addAttachment({
        opportunity_id: opportunityId,
        kind,
        label: label.trim() || null,
        src_path: selected,
      });
      setLabel("");
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <DropdownSelect
          value={kind}
          onChange={(v) => setKind(v as AttachmentKind)}
          ariaLabel={t("attachments.kindLabel")}
          className="w-36"
          options={KINDS.map((k) => ({
            value: k,
            label: t(`attachments.kind.${k}`),
          }))}
        />
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={t("attachments.label")}
          className="h-8 min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-2.5 text-[13px] text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-neutral-400"
        />
        <button
          onClick={() => void pickAndStore()}
          disabled={busy}
          className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-[12px] text-white transition-opacity disabled:opacity-40"
        >
          <Paperclip size={13} />
          {t("attachments.add")}
        </button>
      </div>
      {error && <p className="text-[12px] text-red-500">{error}</p>}

      {items.length === 0 && (
        <p className="py-6 text-center text-[13px] text-neutral-400">
          {t("attachments.empty")}
        </p>
      )}

      <ul className="flex flex-col gap-1.5">
        {items.map((att) => (
          <li
            key={att.id}
            className="group flex items-center gap-2.5 rounded-xl border border-neutral-200 px-3 py-2"
          >
            <FileText size={15} className="shrink-0 text-neutral-400" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-neutral-900">
                {att.label || att.original_name}
              </p>
              <p className="truncate text-[11px] text-neutral-400">
                {att.label ? `${att.original_name} · ` : ""}
                {formatSize(att.size_bytes)} ·{" "}
                {new Date(att.created_at).toLocaleDateString(locale)}
              </p>
            </div>
            <button
              onClick={() => void openAttachment(att).catch(() => {})}
              title={t("attachments.open")}
              className="cursor-pointer rounded p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
            >
              <FolderOpen size={14} />
            </button>
            <button
              onClick={() => void removeAttachment(att).then(reload)}
              title={t("common.delete")}
              className="cursor-pointer rounded p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-500"
            >
              <Trash2 size={14} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
