import { useMemo, useState } from "react";
import { ArrowRightToLine, BriefcaseBusiness } from "lucide-react";
import Drawer from "../drawer/Drawer";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import { useT, useLocale } from "../../i18n/useT";
import { OPPORTUNITY_STATUSES, statusMeta } from "../../domain/status";
import { ViewToggle } from "./KanbanDrawer";
import OpportunityFilters from "../filters/OpportunityFilters";
import CompareCheckbox, { CompareButton } from "../filters/CompareCheckbox";
import FavoriteStar from "../detail/FavoriteStar";
import DuplicateButton from "../detail/DuplicateButton";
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
  const oppTagIds = useOpportunitiesStore((s) => s.oppTagIds);
  const update = useOpportunitiesStore((s) => s.update);
  const [filter, setFilter] = useState<OpportunityStatus | "all">("all");
  const [tagId, setTagId] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const filtered = useMemo(
    () =>
      opportunities.filter((o) => {
        if (filter !== "all" && o.status !== filter) return false;
        if (favoritesOnly && !o.is_favorite) return false;
        if (tagId && !(oppTagIds[o.id] ?? []).includes(tagId)) return false;
        return true;
      }),
    [opportunities, filter, favoritesOnly, tagId, oppTagIds],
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
        <span className="mx-1 h-4 w-px bg-neutral-200" />
        <OpportunityFilters
          tagId={tagId}
          favoritesOnly={favoritesOnly}
          onTagChange={setTagId}
          onFavoritesChange={setFavoritesOnly}
        />
        <span className="ml-auto flex items-center gap-2">
          <CompareButton />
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
          <li key={opp.id} className="flex items-center">
            <button
              onClick={() => openDetail(opp.id)}
              className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-neutral-100"
            >
              <CompareCheckbox id={opp.id} />
              <FavoriteStar
                filled={!!opp.is_favorite}
                onToggle={() =>
                  void update({ id: opp.id, is_favorite: !opp.is_favorite })
                }
              />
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
            <DuplicateButton id={opp.id} />
          </li>
        ))}
      </ul>
    </Drawer>
  );
}
