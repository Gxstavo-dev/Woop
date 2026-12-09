import { useCallback, useEffect, useState } from "react";
import { BriefcaseBusiness, CalendarDays, RotateCcw, Trash2 } from "lucide-react";
import Drawer from "../drawer/Drawer";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import { useT, useLocale } from "../../i18n/useT";
import {
  listTrashedEvents,
  listTrashedOpportunities,
  purgeEvent,
  purgeExpiredEvents,
  purgeExpiredTrash,
  purgeOpportunity,
  restoreEvent,
  restoreOpportunity,
  type TrashedEvent,
  type TrashedOpportunity,
} from "../../db";
import { statusMeta } from "../../domain/status";

export default function TrashDrawer() {
  const t = useT();
  const locale = useLocale();
  const { view, close } = useDrawerStore();
  const open = view === "trash";
  const refreshAll = useOpportunitiesStore((s) => s.refresh);

  const [opps, setOpps] = useState<TrashedOpportunity[]>([]);
  const [events, setEvents] = useState<TrashedEvent[]>([]);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    const [o, e] = await Promise.all([
      listTrashedOpportunities(),
      listTrashedEvents(),
    ]);
    setOpps(o);
    setEvents(e);
  }, []);

  useEffect(() => {
    if (open) void reload();
  }, [open, reload]);

  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
      await Promise.all([reload(), refreshAll()]);
    } finally {
      setBusy(false);
    }
  };

  const empty = opps.length === 0 && events.length === 0;
  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  return (
    <Drawer
      open={open}
      onClose={close}
      variant="center"
      width={560}
      className="h-[70vh]"
      title={t("trash.title")}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-neutral-100 px-4 py-2">
        <p className="text-[12px] text-neutral-500">
          {empty ? t("trash.emptyState") : t("trash.count", { count: opps.length + events.length })}
        </p>
        {!empty && (
          <button
            disabled={busy}
            onClick={() => void act(async () => {
              await purgeExpiredTrash(0);
              await purgeExpiredEvents(0);
            })}
            className="flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-[12px] text-red-500 hover:bg-red-50 disabled:opacity-40"
          >
            <Trash2 size={13} /> {t("trash.empty")}
          </button>
        )}
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto p-2">
        {opps.map((o) => (
          <li
            key={o.id}
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-neutral-100"
          >
            <BriefcaseBusiness size={15} className="shrink-0 text-neutral-400" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-neutral-900">
                {o.company_name}
              </p>
              <p className="truncate text-[12px] text-neutral-500">
                {t(`type.${o.type === "job" ? "jobOffer" : "freelance"}`)}
                {" · "}
                <span className={statusMeta(o.status).textClass}>
                  {t(`status.${o.status}`)}
                </span>
                {" · "}
                {fmtDate(o.deleted_at)}
              </p>
            </div>
            <button
              disabled={busy}
              onClick={() => void act(() => restoreOpportunity(o.id))}
              className="flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[12px] text-blue-600 hover:bg-blue-50 disabled:opacity-40"
            >
              <RotateCcw size={12} /> {t("trash.restore")}
            </button>
            <button
              disabled={busy}
              onClick={() => void act(() => purgeOpportunity(o.id))}
              className="shrink-0 cursor-pointer rounded-md px-2 py-1 text-[12px] text-red-500 hover:bg-red-50 disabled:opacity-40"
            >
              {t("trash.deleteForever")}
            </button>
          </li>
        ))}
        {events.map((ev) => (
          <li
            key={ev.id}
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-neutral-100"
          >
            <CalendarDays size={15} className="shrink-0 text-neutral-400" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium text-neutral-900">
                {ev.title}
              </p>
              <p className="truncate text-[12px] text-neutral-500">
                {t("trash.event")} · {ev.company_name} · {fmtDate(ev.deleted_at)}
              </p>
            </div>
            <button
              disabled={busy}
              onClick={() => void act(() => restoreEvent(ev.id))}
              className="flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[12px] text-blue-600 hover:bg-blue-50 disabled:opacity-40"
            >
              <RotateCcw size={12} /> {t("trash.restore")}
            </button>
            <button
              disabled={busy}
              onClick={() => void act(() => purgeEvent(ev.id))}
              className="shrink-0 cursor-pointer rounded-md px-2 py-1 text-[12px] text-red-500 hover:bg-red-50 disabled:opacity-40"
            >
              {t("trash.deleteForever")}
            </button>
          </li>
        ))}
      </ul>
      <p className="shrink-0 border-t border-neutral-100 px-4 py-2 text-[11px] text-neutral-400">
        {t("trash.retentionHint")}
      </p>
    </Drawer>
  );
}
