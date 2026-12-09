import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, PanelRightClose, Square } from "lucide-react";
import { useDrawerStore } from "../store/useDrawerStore";
import { useOpportunitiesStore } from "../store/useOpportunities";
import { useLocale, useT } from "../i18n/useT";
import { compactMoney, shortDate } from "../utils/time";
import {
  freelanceOutstanding,
  freelanceTotal,
  listFreelanceJobs,
  type FreelanceJob,
} from "../db";
import type { TranslationKey } from "../i18n/translations";

type LogKind = "applied" | "status" | "event" | "created";

interface LogEntry {
  ts: string;
  kind: LogKind;
  text: string;
}

const KIND_LABEL: Record<LogKind, TranslationKey> = {
  applied: "right.logApplied",
  status: "right.logStatus",
  event: "right.logEvent",
  created: "right.logCreated",
};

const KIND_CLASS: Record<LogKind, string> = {
  applied: "text-neutral-500",
  status: "text-amber-600",
  event: "text-mint-700",
  created: "text-neutral-400",
};

export default function Aside({ onHide }: { onHide: () => void }) {
  const t = useT();
  const locale = useLocale();
  const { openPayments, openDetail } = useDrawerStore();
  const opportunities = useOpportunitiesStore((s) => s.opportunities);
  const events = useOpportunitiesStore((s) => s.events);
  const [jobs, setJobs] = useState<FreelanceJob[]>([]);

  const load = useCallback(async () => {
    try {
      setJobs(await listFreelanceJobs({ pendingOnly: true }));
    } catch {
      setJobs([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, opportunities]);

  const log = useMemo(() => {
    const byId = new Map(opportunities.map((o) => [o.id, o]));
    const entries: LogEntry[] = [];
    const now = Date.now();

    for (const o of opportunities) {
      entries.push({ ts: o.applied_at, kind: "applied", text: o.company_name });
      if (
        o.status_changed_at &&
        Math.abs(
          new Date(o.status_changed_at).getTime() -
            new Date(o.applied_at).getTime(),
        ) >
          60_000
      ) {
        entries.push({
          ts: o.status_changed_at,
          kind: "status",
          text: `${t(`status.${o.status}` as TranslationKey)} · ${o.company_name}`,
        });
      }
      if (
        Math.abs(
          new Date(o.created_at).getTime() - new Date(o.applied_at).getTime(),
        ) >
        60_000
      ) {
        entries.push({
          ts: o.created_at,
          kind: "created",
          text: o.company_name,
        });
      }
    }

    for (const ev of events) {
      if (new Date(ev.occurrence_start).getTime() > now) continue;
      const company = byId.get(ev.opportunity_id)?.company_name;
      entries.push({
        ts: ev.occurrence_start,
        kind: "event",
        text: company ? `${ev.title} · ${company}` : ev.title,
      });
    }

    return entries
      .filter((e) => Number.isFinite(new Date(e.ts).getTime()))
      .sort((a, b) => b.ts.localeCompare(a.ts))
      .slice(0, 16);
  }, [opportunities, events, t]);

  return (
    <aside className="flex h-full w-[380px] shrink-0 flex-col border-l border-line bg-surface">
      <header
        data-tauri-drag-region
        className="flex h-11 shrink-0 items-center gap-2 px-3"
      >
        <span data-tauri-drag-region className="text-[12px] font-semibold">
          {t("payments.title")}
        </span>
        <span className="rounded-[4px] bg-neutral-100 px-1.5 py-[2px] font-mono text-[9px] uppercase tracking-[0.08em] text-neutral-500">
          {t("right.pendingChip", { count: jobs.length })}
        </span>
        <button
          onClick={openPayments}
          className="ml-auto flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-line bg-white px-2 text-[10.5px] text-neutral-600 transition-colors hover:bg-neutral-50"
        >
          {t("common.open")}
          <ChevronDown size={11} strokeWidth={2} />
        </button>
        <button
          onClick={onHide}
          className="icon-btn size-6"
          aria-label={t("right.hidePanel")}
          title={t("right.hidePanel")}
        >
          <PanelRightClose size={13} strokeWidth={1.9} />
        </button>
      </header>

      <div className="max-h-[45%] min-h-0 shrink-0 overflow-y-auto px-2 py-1">
        {jobs.length === 0 && (
          <p className="px-2 py-4 text-center text-[11px] text-neutral-400">
            {t("right.emptyPayments")}
          </p>
        )}
        {jobs.map((job) => {
          const total = freelanceTotal(job);
          const out = freelanceOutstanding(job);
          return (
            <button
              key={job.opportunity_id}
              onClick={() => openDetail(job.opportunity_id)}
              className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-[6px] text-left transition-colors hover:bg-neutral-50"
            >
              <Square
                size={12}
                strokeWidth={1.8}
                className="shrink-0 text-neutral-300"
              />
              <span className="min-w-0 flex-1 truncate font-mono text-[10.5px] text-neutral-600">
                {job.client_name || job.company_name}
              </span>
              <span className="flex shrink-0 items-center gap-1">
                {total != null && (
                  <span className="pill-add">
                    +{compactMoney(total, job.currency, locale)}
                  </span>
                )}
                {out != null && out > 0 && (
                  <span className="pill-del">
                    -{compactMoney(out, job.currency, locale)}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex h-8 shrink-0 items-center border-y border-line px-3">
        <span className="text-[11px] font-medium text-neutral-600">
          {t("right.log")}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2 font-mono text-[10px] leading-[1.9]">
        {log.length === 0 && (
          <p className="py-4 text-center text-[10.5px] text-neutral-400">
            {t("right.logEmpty")}
          </p>
        )}
        {log.map((entry, i) => (
          <div
            key={`${entry.ts}-${entry.kind}-${i}`}
            className="flex items-baseline gap-2.5 whitespace-nowrap py-[2px]"
          >
            <span className="w-[42px] shrink-0 text-neutral-400">
              {shortDate(entry.ts, locale)}
            </span>
            <span className={`w-[64px] shrink-0 ${KIND_CLASS[entry.kind]}`}>
              {t(KIND_LABEL[entry.kind])}
            </span>
            <span className="min-w-0 flex-1 truncate text-neutral-500">
              {entry.text}
            </span>
          </div>
        ))}
      </div>
    </aside>
  );
}
