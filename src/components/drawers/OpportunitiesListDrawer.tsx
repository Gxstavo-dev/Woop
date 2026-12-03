import { useMemo, useState } from "react";
import { ArrowRightToLine, BriefcaseBusiness } from "lucide-react";
import Drawer from "../drawer/Drawer";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import { useT, useLocale } from "../../i18n/useT";
import { OPPORTUNITY_STATUSES, statusMeta } from "../../domain/status";
import { ViewToggle } from "./KanbanDrawer";
import type { Opportunity, OpportunityStatus, SalaryPeriod } from "../../db";

const FILTERS: { value: OpportunityStatus | "all" }[] = [
  { value: "all" },
  ...OPPORTUNITY_STATUSES.map((s) => ({ value: s.id })),
];

export default function OpportunitiesListDrawer() {
  const t = useT();
  const locale = useLocale();
  const { view, openDetail, close } = useDrawerStore();
  const open = view === "list";
  const opportunities = useOpportunitiesStore((s) => s.opportunities);
  const [filter, setFilter] = useState<OpportunityStatus | "all">("all");

  const filtered = useMemo(
    () =>
      filter === "all"
        ? opportunities
        : opportunities.filter((o) => o.status === filter),
    [opportunities, filter],
  );

  const formatDate = (iso: string) =>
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
      width={640}
      className="h-[70vh]"
      title={t("list.title", { count: filtered.length })}
    >
      <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-neutral-100 px-4 py-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`cursor-pointer rounded-full px-3 py-1 text-[12px] transition-colors ${
              filter === f.value
                ? "bg-neutral-900 text-white"
                : "text-neutral-500 hover:bg-neutral-100"
            }`}
          >
            {t(`statusPlural.${f.value}`)}
          </button>
        ))}
        <span className="ml-auto">
          <ViewToggle />
        </span>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto p-2">
        {filtered.length === 0 && (
          <li className="px-3 py-6 text-center text-[13px] text-neutral-400">
            {t("list.empty")}
          </li>
        )}
        {filtered.map((opp: Opportunity) => (
          <li key={opp.id}>
            <button
              onClick={() => openDetail(opp.id)}
              className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-neutral-100"
            >
              <BriefcaseBusiness
                size={15}
                className="shrink-0 text-neutral-400"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-neutral-900">
                  {opp.company_name}
                </p>
                <p className="truncate text-[12px] text-neutral-500">
                  {t(`type.${opp.type}`)}
                  {opp.location ? ` · ${opp.location}` : ""}
                  {opp.salary_amount != null &&
                    ` · $${opp.salary_amount.toLocaleString(locale)} ${t(`period.${opp.salary_period}` as `period.${SalaryPeriod}`)}`}
                </p>
              </div>
              <span className="shrink-0 text-[12px] text-neutral-400">
                {formatDate(opp.applied_at)}
              </span>
              <span
                className={`w-20 shrink-0 text-right text-[12px] ${statusMeta(opp.status).textClass}`}
              >
                {t(`status.${opp.status}`)}
              </span>
              <ArrowRightToLine
                size={14}
                className="shrink-0 text-neutral-300"
              />
            </button>
          </li>
        ))}
      </ul>
    </Drawer>
  );
}
