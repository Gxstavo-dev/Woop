import { useCallback, useEffect, useState } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import { CalendarPlus, Download, Pencil, Repeat2, Trash2 } from "lucide-react";
import {
  createEvent,
  deleteEventOccurrence,
  editEventOccurrence,
  listEventsInRange,
  removeEvent,
  updateEvent,
  type EventInput,
  type EventOccurrence,
} from "../../db";
import {
  buildRecurrenceRule,
  parseRecurrenceRule,
  type RecurrenceFreq,
} from "../../domain/recurrence";
import { buildICalendar, type IcsEventInput } from "../../lib/ics";
import { useT, useLocale } from "../../i18n/useT";
import { useSettingsStore } from "../../store/useSettings";
import DropdownSelect from "../fields/DropdownSelect";

const FREQS: (RecurrenceFreq | "none")[] = ["none", "DAILY", "WEEKLY", "MONTHLY"];
type FreqKey =
  | "events.freq.none"
  | "events.freq.daily"
  | "events.freq.weekly"
  | "events.freq.monthly";
type UnitKey = "events.unit.daily" | "events.unit.weekly" | "events.unit.monthly";
const FREQ_KEY: Record<RecurrenceFreq | "none", FreqKey> = {
  none: "events.freq.none",
  DAILY: "events.freq.daily",
  WEEKLY: "events.freq.weekly",
  MONTHLY: "events.freq.monthly",
};
const UNIT_KEY: Record<RecurrenceFreq, UnitKey> = {
  DAILY: "events.unit.daily",
  WEEKLY: "events.unit.weekly",
  MONTHLY: "events.unit.monthly",
};

function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(v: string): string {
  return new Date(v).toISOString();
}

interface EventFormState {
  title: string;
  starts: string;
  ends: string;
  location: string;
  freq: RecurrenceFreq | "none";
  interval: number;
}

const emptyForm = (): EventFormState => ({
  title: "",
  starts: toLocalInput(new Date(Date.now() + 3600_000).toISOString()),
  ends: "",
  location: "",
  freq: "none",
  interval: 1,
});

function formFromOccurrence(occ: EventOccurrence): EventFormState {
  const rule = parseRecurrenceRule(occ.recurrence_rule);
  return {
    title: occ.title,
    starts: toLocalInput(occ.occurrence_start),
    ends: occ.ends_at ? toLocalInput(occ.ends_at) : "",
    location: occ.location ?? "",
    freq: rule?.freq ?? "none",
    interval: rule?.interval ?? 1,
  };
}

function formToInput(form: EventFormState, opportunityId: string): EventInput {
  const rule =
    form.freq === "none"
      ? null
      : buildRecurrenceRule({
          freq: form.freq,
          interval: form.interval,
          until: null,
          count: null,
        });
  return {
    opportunity_id: opportunityId,
    title: form.title.trim(),
    starts_at: fromLocalInput(form.starts),
    ends_at: form.ends ? fromLocalInput(form.ends) : null,
    location: form.location.trim() || null,
    recurrence_rule: rule,
  };
}

function occurrenceToIcs(
  occ: EventOccurrence,
  reminderMinutes: number,
  companyName?: string,
): IcsEventInput {
  return {
    uid: `${occ.id}-${occ.occurrence_start}`,
    title: occ.title,
    startsAt: occ.occurrence_start,
    endsAt: occ.ends_at,
    location: occ.location,
    description: companyName ? `woop — ${companyName}` : "woop",
    reminderMinutes,
    // Una ocurrencia suelta se exporta sin RRULE (el evento completo con
    // serie se exporta desde la fila padre si se edita la serie entera).
    recurrenceRule: null,
    exdates: null,
  };
}

interface Props {
  opportunityId: string;
  companyName?: string;
}

export default function EventsTab({ opportunityId, companyName }: Props) {
  const t = useT();
  const locale = useLocale();
  const reminderMinutes = parseInt(
    useSettingsStore((s) => s.settings?.reminderMinutes ?? "30"),
    10,
  );

  const [events, setEvents] = useState<EventOccurrence[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<EventFormState>(emptyForm);
  const [editing, setEditing] = useState<EventOccurrence | null>(null);
  const [scope, setScope] = useState<"single" | "series">("single");
  const [pendingDelete, setPendingDelete] = useState<EventOccurrence | null>(null);
  const [deleteScope, setDeleteScope] = useState<"single" | "series">("single");
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    const from = new Date(Date.now() - 400 * 86400_000);
    const to = new Date(Date.now() + 800 * 86400_000);
    setEvents(await listEventsInRange(from, to, { opportunityId }));
  }, [opportunityId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setShowForm(true);
  };

  const openEdit = (occ: EventOccurrence) => {
    setEditing(occ);
    setScope("single");
    setForm(formFromOccurrence(occ));
    setShowForm(true);
  };

  const submit = async () => {
    if (busy || !form.title.trim() || !form.starts) return;
    setBusy(true);
    try {
      const input = formToInput(form, opportunityId);
      if (!editing) {
        await createEvent(input);
      } else if (editing.is_recurrence && scope === "single") {
        await editEventOccurrence(editing.id, editing.occurrence_start, {
          title: input.title,
          starts_at: input.starts_at,
          ends_at: input.ends_at,
          location: input.location,
          recurrence_rule: input.recurrence_rule,
        });
      } else if (editing.is_recurrence && scope === "series") {
        // "Toda la serie": se aplica a la fila padre. El desplazamiento que el
        // usuario hizo sobre la ocurrencia se aplica al DTSTART original para
        // no mover la serie si no tocó las fechas.
        const offset =
          new Date(input.starts_at).getTime() -
          new Date(editing.occurrence_start).getTime();
        const seriesStart = new Date(
          new Date(editing.series_starts_at).getTime() + offset,
        ).toISOString();
        const seriesEnd = input.ends_at
          ? new Date(
              new Date(editing.series_starts_at).getTime() +
                offset +
                (new Date(editing.ends_at ?? editing.occurrence_start).getTime() -
                  new Date(editing.occurrence_start).getTime()),
            ).toISOString()
          : null;
        await updateEvent(editing.id, {
          title: input.title,
          starts_at: seriesStart,
          ends_at: seriesEnd,
          location: input.location,
          recurrence_rule: input.recurrence_rule,
        });
      } else {
        await updateEvent(editing.id, {
          title: input.title,
          starts_at: input.starts_at,
          ends_at: input.ends_at,
          location: input.location,
          recurrence_rule: input.recurrence_rule,
        });
      }
      setShowForm(false);
      setEditing(null);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const askDelete = (occ: EventOccurrence) => {
    setPendingDelete(occ);
    setDeleteScope("single");
  };

  const handleDelete = async () => {
    const occ = pendingDelete;
    if (!occ || busy) return;
    setBusy(true);
    try {
      if (occ.is_recurrence && deleteScope === "series") {
        await removeEvent(occ.id);
      } else {
        await deleteEventOccurrence(occ.id, occ.occurrence_start);
      }
      setPendingDelete(null);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const exportIcs = async (occ: EventOccurrence) => {
    const path = await save({
      defaultPath: `${occ.title.replace(/[^\wáéíóúñü -]/gi, "")}.ics`,
      filters: [{ name: "iCalendar", extensions: ["ics"] }],
    });
    if (!path) return;
    const ics = buildICalendar([
      occurrenceToIcs(occ, reminderMinutes, companyName),
    ]);
    await writeTextFile(path, ics);
  };

  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleString(locale, {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  const inputCls =
    "w-full rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-[13px] text-neutral-900 outline-none focus:border-neutral-400";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-[12px] font-medium text-neutral-500">
          {t("events.count", { count: events.length })}
        </p>
        <button
          onClick={openCreate}
          className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-[13px] text-white transition-opacity hover:opacity-85"
        >
          <CalendarPlus size={14} />
          {t("events.add")}
        </button>
      </div>

      {showForm && (
        <div className="flex flex-col gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
          <input
            className={inputCls}
            placeholder={t("events.titlePlaceholder")}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-[11px] text-neutral-500">
              {t("events.startsAt")}
              <input
                type="datetime-local"
                className={inputCls}
                value={form.starts}
                onChange={(e) => setForm({ ...form, starts: e.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-neutral-500">
              {t("events.endsAt")}
              <input
                type="datetime-local"
                className={inputCls}
                value={form.ends}
                onChange={(e) => setForm({ ...form, ends: e.target.value })}
              />
            </label>
          </div>
          <input
            className={inputCls}
            placeholder={t("events.locationPlaceholder")}
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
          />
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-neutral-500">{t("events.repeat")}</span>
            <div className="w-32">
              <DropdownSelect
                value={form.freq}
                onChange={(v) => setForm({ ...form, freq: v as EventFormState["freq"] })}
                ariaLabel={t("events.repeat")}
                options={FREQS.map((f) => ({
                  value: f,
                  label: t(FREQ_KEY[f]),
                }))}
              />
            </div>
            {form.freq !== "none" && (
              <label className="flex items-center gap-1 text-[11px] text-neutral-500">
                {t("events.every")}
                <input
                  type="number"
                  min={1}
                  max={52}
                  className="w-14 rounded-lg border border-neutral-200 bg-white px-2 py-1 text-[13px] outline-none focus:border-neutral-400"
                  value={form.interval}
                  onChange={(e) =>
                    setForm({ ...form, interval: Math.max(1, parseInt(e.target.value, 10) || 1) })
                  }
                />
                {t(UNIT_KEY[form.freq])}
              </label>
            )}
          </div>

          {(editing?.is_recurrence ?? false) && (
            <div className="flex items-center gap-2 rounded-lg bg-amber-50 px-2 py-1.5">
              <Repeat2 size={13} className="text-amber-600" />
              <span className="text-[11px] text-amber-800">{t("events.seriesWarning")}</span>
              <div className="ml-auto flex gap-1">
                {(["single", "series"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setScope(s)}
                    className={`cursor-pointer rounded-md px-2 py-0.5 text-[11px] ${
                      scope === s
                        ? "bg-amber-200 font-medium text-amber-900"
                        : "text-amber-700 hover:bg-amber-100"
                    }`}
                  >
                    {t(`events.scope.${s}`)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              onClick={() => {
                setShowForm(false);
                setEditing(null);
              }}
              className="cursor-pointer rounded-lg px-3 py-1.5 text-[13px] text-neutral-500 hover:bg-neutral-100"
            >
              {t("common.cancel")}
            </button>
            <button
              onClick={() => void submit()}
              disabled={busy || !form.title.trim() || !form.starts}
              className="cursor-pointer rounded-lg bg-neutral-900 px-3 py-1.5 text-[13px] text-white transition-opacity hover:opacity-85 disabled:opacity-40"
            >
              {editing ? t("common.save") : t("events.add")}
            </button>
          </div>
        </div>
      )}

      <ul className="flex flex-col divide-y divide-neutral-100">
        {events.map((occ) => (
          <li key={occ.occurrence_id} className="flex items-center gap-2 py-2">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 truncate text-[13px] font-medium text-neutral-900">
                {occ.is_recurrence && <Repeat2 size={12} className="shrink-0 text-neutral-400" />}
                <span className="truncate">{occ.title}</span>
              </p>
              <p className="truncate text-[12px] text-neutral-500">
                {fmtDate(occ.occurrence_start)}
                {occ.location ? ` · ${occ.location}` : ""}
              </p>
            </div>
            <button
              onClick={() => void exportIcs(occ)}
              title={t("events.exportIcs")}
              className="cursor-pointer rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
            >
              <Download size={14} />
            </button>
            <button
              onClick={() => openEdit(occ)}
              title={t("common.edit")}
              className="cursor-pointer rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
            >
              <Pencil size={14} />
            </button>
            <button
              onClick={() => askDelete(occ)}
              title={t("common.delete")}
              className={`cursor-pointer rounded-md p-1.5 transition-colors ${
                pendingDelete?.occurrence_id === occ.occurrence_id
                  ? "bg-red-50 text-red-500"
                  : "text-neutral-400 hover:bg-neutral-100 hover:text-red-500"
              }`}
            >
              <Trash2 size={14} />
            </button>
          </li>
        ))}
        {events.length === 0 && !showForm && (
          <li className="py-6 text-center text-[13px] text-neutral-400">
            {t("events.empty")}
          </li>
        )}
      </ul>

      {pendingDelete && (
        <div className="flex flex-col gap-2 rounded-lg bg-red-50 px-3 py-2">
          <span className="text-[12px] text-red-600">
            {pendingDelete.is_recurrence && deleteScope === "series"
              ? t("events.confirmDeleteSeries")
              : t("events.confirmDeleteOne")}
          </span>
          {pendingDelete.is_recurrence && (
            <div className="flex items-center gap-1">
              <Repeat2 size={12} className="text-red-400" />
              {(["single", "series"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setDeleteScope(s)}
                  className={`cursor-pointer rounded-md px-2 py-0.5 text-[11px] ${
                    deleteScope === s
                      ? "bg-red-200 font-medium text-red-800"
                      : "text-red-600 hover:bg-red-100"
                  }`}
                >
                  {t(`events.scope.${s}`)}
                </button>
              ))}
            </div>
          )}
          <div className="flex justify-end gap-1">
            <button
              onClick={() => setPendingDelete(null)}
              className="cursor-pointer rounded-md px-2 py-1 text-[12px] text-neutral-500 hover:bg-neutral-100"
            >
              {t("common.cancel")}
            </button>
            <button
              onClick={() => void handleDelete()}
              disabled={busy}
              className="cursor-pointer rounded-md bg-red-500 px-2 py-1 text-[12px] font-medium text-white disabled:opacity-50"
            >
              {t("common.delete")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
