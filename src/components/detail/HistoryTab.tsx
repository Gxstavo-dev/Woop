import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  Mail,
  MessageSquare,
  Phone,
  StickyNote,
  Trash2,
  Video,
} from "lucide-react";
import {
  addActivity,
  listActivity,
  removeActivity,
  updateActivity,
  type ActivityEntry,
  type ActivityKind,
} from "../../db";
import { useT, useLocale } from "../../i18n/useT";
import type { OpportunityStatus } from "../../domain/status";
import DropdownSelect from "../fields/DropdownSelect";

const KINDS: ActivityKind[] = [
  "note",
  "call",
  "email",
  "interview",
  "other",
];

const KIND_ICON: Record<ActivityKind, ReactNode> = {
  note: <StickyNote size={13} />,
  call: <Phone size={13} />,
  email: <Mail size={13} />,
  interview: <Video size={13} />,
  status_change: <span className="text-[11px]">⇄</span>,
  other: <MessageSquare size={13} />,
};

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(v: string): string {
  return new Date(v).toISOString();
}

interface EntryFormProps {
  initial?: ActivityEntry;
  onSubmit: (data: {
    kind: ActivityKind;
    body: string;
    occurred_at: string;
  }) => Promise<void>;
  onCancel?: () => void;
}

function EntryForm({ initial, onSubmit, onCancel }: EntryFormProps) {
  const t = useT();
  const [kind, setKind] = useState<ActivityKind>(
    initial?.kind && initial.kind !== "status_change" ? initial.kind : "note",
  );
  const [body, setBody] = useState(initial?.body ?? "");
  const [when, setWhen] = useState(
    toLocalInput(initial?.occurred_at ?? new Date().toISOString()),
  );
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onSubmit({ kind, body: body.trim(), occurred_at: fromLocalInput(when) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-neutral-200 bg-neutral-50/60 p-3">
      <div className="flex items-center gap-2">
        <DropdownSelect
          value={kind}
          onChange={(v) => setKind(v as ActivityKind)}
          ariaLabel={t("history.kindLabel")}
          className="w-32"
          options={KINDS.map((k) => ({
            value: k,
            label: t(`history.kind.${k}`),
          }))}
        />
        <input
          type="datetime-local"
          value={when}
          onChange={(e) => setWhen(e.target.value)}
          className="h-8 rounded-lg border border-neutral-200 bg-white px-2 text-[12px] text-neutral-700 outline-none focus:border-neutral-400"
        />
      </div>
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={t("history.bodyPlaceholder")}
        rows={2}
        className="w-full resize-none rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-[13px] text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-neutral-400"
      />
      <div className="flex justify-end gap-2">
        {onCancel && (
          <button
            onClick={onCancel}
            className="cursor-pointer rounded-lg px-3 py-1 text-[12px] text-neutral-500 hover:bg-neutral-100"
          >
            {t("common.cancel")}
          </button>
        )}
        <button
          onClick={() => void submit()}
          disabled={busy || !body.trim()}
          className="cursor-pointer rounded-lg bg-neutral-900 px-3 py-1 text-[12px] text-white transition-opacity disabled:opacity-40"
        >
          {t("common.save")}
        </button>
      </div>
    </div>
  );
}

export default function HistoryTab({ opportunityId }: { opportunityId: string }) {
  const t = useT();
  const locale = useLocale();
  const [entries, setEntries] = useState<ActivityEntry[]>([]);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setEntries(await listActivity(opportunityId));
  }, [opportunityId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleString(locale, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  const statusChangeText = (e: ActivityEntry): string => {
    try {
      const meta = e.meta ? (JSON.parse(e.meta) as { from?: string; to?: string }) : {};
      const from = meta.from ? t(`status.${meta.from}` as `status.${OpportunityStatus}`) : "?";
      const to = meta.to ? t(`status.${meta.to}` as `status.${OpportunityStatus}`) : "?";
      return `${from} → ${to}`;
    } catch {
      return "";
    }
  };

  const timeline = [...entries].sort(
    (a, b) => b.occurred_at.localeCompare(a.occurred_at),
  );

  return (
    <div className="flex flex-col gap-3">
      {adding ? (
        <EntryForm
          onSubmit={async (data) => {
            await addActivity({ opportunity_id: opportunityId, ...data });
            setAdding(false);
            await reload();
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="w-fit cursor-pointer rounded-lg border border-dashed border-neutral-300 px-3 py-1.5 text-[12px] text-neutral-500 transition-colors hover:border-neutral-400 hover:text-neutral-700"
        >
          + {t("history.add")}
        </button>
      )}

      {timeline.length === 0 && !adding && (
        <p className="py-6 text-center text-[13px] text-neutral-400">
          {t("history.empty")}
        </p>
      )}

      <ol className="relative ml-1.5 flex flex-col gap-0 border-l border-neutral-200 pl-4">
        {timeline.map((e) => {
          const isStatus = e.kind === "status_change";
          const editing = editingId === e.id;
          return (
            <li key={e.id} className="relative pb-4 last:pb-0">
              <span
                className={`absolute -left-[21px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-500 ${isStatus ? "text-[9px]" : ""}`}
              >
                {KIND_ICON[e.kind]}
              </span>
              {editing ? (
                <EntryForm
                  initial={e}
                  onSubmit={async (data) => {
                    await updateActivity(e.id, data);
                    setEditingId(null);
                    await reload();
                  }}
                  onCancel={() => setEditingId(null)}
                />
              ) : (
                <div className="group">
                  <div className="flex items-baseline gap-2">
                    <span className="text-[12px] font-medium text-neutral-700">
                      {isStatus
                        ? t("history.statusChange")
                        : t(`history.kind.${e.kind}`)}
                    </span>
                    <span className="text-[11px] text-neutral-400">
                      {fmtDate(e.occurred_at)}
                    </span>
                    {!isStatus && (
                      <span className="ml-auto flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                          onClick={() => setEditingId(e.id)}
                          className="cursor-pointer rounded px-1.5 py-0.5 text-[11px] text-neutral-500 hover:bg-neutral-100"
                        >
                          {t("common.edit")}
                        </button>
                        <button
                          onClick={() => void removeActivity(e.id).then(reload)}
                          className="cursor-pointer rounded p-1 text-neutral-400 hover:bg-red-50 hover:text-red-500"
                          aria-label={t("common.delete")}
                        >
                          <Trash2 size={12} />
                        </button>
                      </span>
                    )}
                  </div>
                  {isStatus ? (
                    <p className="mt-0.5 text-[12px] text-neutral-500">
                      {statusChangeText(e)}
                    </p>
                  ) : (
                    e.body && (
                      <p className="mt-0.5 whitespace-pre-wrap text-[13px] leading-relaxed text-neutral-800">
                        {e.body}
                      </p>
                    )
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
