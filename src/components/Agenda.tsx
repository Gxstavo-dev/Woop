import { useMemo } from "react";
import { CalendarDays } from "lucide-react";
import { useOpportunitiesStore } from "../store/useOpportunities";
import { useDrawerStore } from "../store/useDrawerStore";
import { useT, useLocale } from "../i18n/useT";
import type { Opportunity, OpportunityStatus } from "../db";

interface AgendaItem {
  key: string;
  date: Date;
  kind: "opp" | "event";
  opp?: Opportunity;
  title: string;
  status?: OpportunityStatus;
}

/** Variante "agenda": lista cronológica de aplicaciones y citas. */
export default function Agenda() {
  const t = useT();
  const locale = useLocale();
  const opportunities = useOpportunitiesStore((s) => s.opportunities);
  const events = useOpportunitiesStore((s) => s.events);
  const openDetail = useDrawerStore((s) => s.openDetail);

  const items = useMemo<AgendaItem[]>(() => {
    const out: AgendaItem[] = [];
    for (const o of opportunities) {
      out.push({
        key: `o-${o.id}`,
        date: new Date(o.applied_at),
        kind: "opp",
        opp: o,
        title: o.company_name,
        status: o.status,
      });
    }
    for (const e of events) {
      out.push({
        key: `e-${e.id}`,
        date: new Date(e.starts_at),
        kind: "event",
        title: e.title,
      });
    }
    return out.sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 30);
  }, [opportunities, events]);

  const dayFmt = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const timeFmt = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="w-full max-w-sm text-sm text-neutral-900">
      <div className="mb-3 flex items-center gap-2">
        <CalendarDays size={14} />
        <p className="text-[13px] font-medium">{t("calendar.agendaTitle")}</p>
      </div>
      <div className="max-h-80 overflow-y-auto lg:max-h-none">
        {items.map((it) => (
          <button
            key={it.key}
            disabled={it.kind !== "opp"}
            onClick={() => it.opp && openDetail(it.opp.id)}
            className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left ${
              it.kind === "opp" ? "cursor-pointer hover:bg-neutral-100" : "cursor-default"
            }`}
          >
            <span className="w-16 shrink-0 text-[11px] text-neutral-400">
              {dayFmt.format(it.date)}
            </span>
            <span
              className={`size-2 shrink-0 rounded-full ${
                it.kind === "event" ? "bg-blue-500" : "bg-neutral-300"
              }`}
            />
            <span className="min-w-0 flex-1 truncate text-[13px]">
              {it.title}
            </span>
            <span className="shrink-0 text-[11px] text-neutral-400">
              {timeFmt.format(it.date)}
            </span>
            {it.status && (
              <span className="shrink-0 text-[11px] text-neutral-400 capitalize">
                {t(`status.${it.status}`)}
              </span>
            )}
          </button>
        ))}
        {items.length === 0 && (
          <p className="px-2 py-3 text-[13px] text-neutral-500">
            {t("recents.empty")}
          </p>
        )}
      </div>
      <div className="mt-3 flex items-center gap-4 text-[11px] text-neutral-500">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-neutral-300" />
          {t("calendar.legendOffer")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-blue-500" />
          {t("calendar.legendEvent")}
        </span>
      </div>
    </div>
  );
}
