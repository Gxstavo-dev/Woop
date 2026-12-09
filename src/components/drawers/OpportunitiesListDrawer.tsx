import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRightToLine,
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import View from "../../ui/View";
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
  const { openDetail, close } = useDrawerStore();
  const opportunities = useOpportunitiesStore((s) => s.opportunities);
  const update = useOpportunitiesStore((s) => s.update);
  const [filter, setFilter] = useState<OpportunityStatus | "all">("all");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const updateArrows = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 1);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }, []);

  useEffect(
    () => () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    },
    [],
  );

  useEffect(() => {
    updateArrows();
    const el = scrollRef.current;
    const content = contentRef.current;
    const ro = new ResizeObserver(updateArrows);
    if (el) ro.observe(el);
    if (content) ro.observe(content);
    window.addEventListener("resize", updateArrows);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateArrows);
    };
  }, [updateArrows]);

  const scrollFilters = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const target = Math.min(
      max,
      Math.max(
        0,
        el.scrollLeft +
          direction * Math.max(160, Math.round(el.clientWidth * 0.6)),
      ),
    );
    if (target === el.scrollLeft) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.scrollLeft = target;
      updateArrows();
      return;
    }
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    const from = el.scrollLeft;
    const start = performance.now();
    const duration = 260;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.scrollLeft = from + (target - from) * eased;
      if (p < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        updateArrows();
      }
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const filtered = useMemo(
    () =>
      opportunities.filter((o) => {
        if (filter !== "all" && o.status !== filter) return false;
        if (favoritesOnly && !o.is_favorite) return false;
        return true;
      }),
    [opportunities, filter, favoritesOnly],
  );

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    const sameYear = d.getFullYear() === new Date().getFullYear();
    return d.toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      ...(sameYear ? {} : { year: "numeric" }),
    });
  };

  return (
    <View
      title={t("list.title", { count: filtered.length })}
      onClose={close}
    >
      <div className="flex shrink-0 items-center gap-1.5 border-b border-neutral-100 px-4 py-2">
        <div className="relative min-w-0 flex-1">
          <div
            ref={scrollRef}
            onScroll={updateArrows}
            className="no-scrollbar overflow-x-auto"
          >
            <div ref={contentRef} className="flex w-max items-center gap-1">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  onClick={() => setFilter(f.value)}
                  className={`shrink-0 cursor-pointer whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] transition-colors ${
                    filter === f.value
                      ? "bg-neutral-900 text-white"
                      : "text-neutral-500 hover:bg-neutral-100"
                  }`}
                >
                  {t(`statusPlural.${f.value}`)}
                </button>
              ))}
              <span className="mx-1 h-4 w-px shrink-0 bg-neutral-200" />
              <OpportunityFilters
                favoritesOnly={favoritesOnly}
                onFavoritesChange={setFavoritesOnly}
              />
            </div>
          </div>
          {canRight && (
            <div className="pointer-events-none absolute inset-y-0 right-0 w-5 bg-gradient-to-l from-surface to-transparent" />
          )}
        </div>
        {(canLeft || canRight) && (
          <span className="flex shrink-0 items-center">
            {canLeft && (
              <button
                onClick={() => scrollFilters(-1)}
                className="icon-btn size-6"
                aria-label={t("list.scrollLeft")}
                title={t("list.scrollLeft")}
              >
                <ChevronLeft size={12} strokeWidth={2} />
              </button>
            )}
            {canRight && (
              <button
                onClick={() => scrollFilters(1)}
                className="icon-btn size-6"
                aria-label={t("list.scrollRight")}
                title={t("list.scrollRight")}
              >
                <ChevronRight size={12} strokeWidth={2} />
              </button>
            )}
          </span>
        )}
        <span className="flex shrink-0 items-center gap-2 pl-1.5">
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
              className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-neutral-50"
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
              <span className="shrink-0 whitespace-nowrap text-[11.5px] text-neutral-400">
                {formatDate(opp.applied_at)}
              </span>
              <span
                className={`shrink-0 whitespace-nowrap text-right text-[11.5px] ${statusMeta(opp.status).textClass}`}
              >
                {t(`status.${opp.status}`)}
              </span>
              <ArrowRightToLine
                size={13}
                className="shrink-0 text-neutral-300"
              />
            </button>
            <DuplicateButton id={opp.id} />
          </li>
        ))}
      </ul>
    </View>
  );
}
