import { ArrowUpRight } from "lucide-react";
import { motion } from "motion/react";
import { useOpportunitiesStore } from "../store/useOpportunities";
import { useDrawerStore } from "../store/useDrawerStore";
import { useT, useLocale } from "../i18n/useT";
import { statusMeta } from "../domain/status";
import type { Opportunity, OpportunityStatus } from "../db";
import { fadeUp } from "../ui/motion";

interface RecentItemTypes {
  opp: Opportunity;
  onClick?: () => void;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

function RecentItem({ opp, onClick }: RecentItemTypes) {
  const t = useT();
  const locale = useLocale();
  const meta = statusMeta(opp.status as OpportunityStatus);
  const date = new Date(opp.applied_at).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
  });

  return (
    <button
      onClick={onClick}
      className="group flex items-center gap-3 border-b border-line/70 py-2.5 text-left last:border-b-0"
    >
      <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-[9.5px] font-semibold uppercase tracking-wide text-neutral-500">
        {initials(opp.company_name) || "–"}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12.5px] font-medium leading-tight text-neutral-900">
          {opp.company_name}
        </span>
        <span className="mt-0.5 block truncate text-[10.5px] text-neutral-400">
          {t(`type.${opp.type}`)}
          {opp.location ? ` · ${opp.location}` : ""}
        </span>
      </span>
      <span
        className={`chip shrink-0 bg-neutral-50 ${meta.textClass}`}
      >
        <span className={`size-1.5 rounded-full ${meta.dotClass}`} />
        {t(`status.${opp.status}`)}
      </span>
      <span className="w-12 shrink-0 text-right text-[10.5px] tabular-nums text-neutral-400">
        {date}
      </span>
      <ArrowUpRight
        size={13}
        className="shrink-0 text-neutral-300 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-neutral-900"
      />
    </button>
  );
}

export default function Recents() {
  const t = useT();
  const opportunities = useOpportunitiesStore((s) => s.opportunities);
  const openDetail = useDrawerStore((s) => s.openDetail);
  const openList = useDrawerStore((s) => s.openList);
  const limit = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recent = opportunities
    .filter((o) => new Date(o.applied_at).getTime() >= limit)
    .slice(0, 6);

  return (
    <motion.article variants={fadeUp} className="card flex h-full flex-col p-5">
      <header className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[13px] font-medium">{t("recents.title")}</h2>
          <p className="mt-0.5 text-[11px] text-neutral-400">
            {t("recents.subtitle")}
          </p>
        </div>
        <button
          onClick={openList}
          className="cursor-pointer text-[11px] text-neutral-400 transition-colors hover:text-neutral-900"
        >
          {t("home.viewAll")}
        </button>
      </header>

      <div className="mt-3 flex flex-col">
        {recent.map((opp) => (
          <RecentItem
            key={opp.id}
            opp={opp}
            onClick={() => openDetail(opp.id)}
          />
        ))}
        {recent.length === 0 && (
          <p className="py-6 text-[12px] text-neutral-400">{t("recents.empty")}</p>
        )}
      </div>
    </motion.article>
  );
}
