import { ArrowRightFromLine, Clock } from "lucide-react";
import { useOpportunitiesStore } from "../store/useOpportunities";
import { useDrawerStore } from "../store/useDrawerStore";
import { useT } from "../i18n/useT";
import type { OpportunityStatus } from "../db";

const STATUS_COLOR: Record<OpportunityStatus, string> = {
  pending: "text-yellow-500",
  hired: "text-green-500",
  rejected: "text-red-500",
};

interface RecentItemTypes {
  label: string;
  status: OpportunityStatus;
  appliedAt: string;
  index: number;
  onClick?: () => void;
}

function RecentItem({ label, status, index, onClick }: RecentItemTypes) {
  const t = useT();
  return (
    <button
      className="w-full h-10 flex items-center gap-2 cursor-pointer rounded-lg hover:bg-neutral-100"
      key={index}
      onClick={onClick}
    >
      <section className="h-full flex-1 flex items-center gap-2 min-w-0">
        <Clock size={13} className="shrink-0" />
        <p className="text-[13px] select-none truncate">{label}</p>
      </section>
      <section className="w-30 h-full flex items-center justify-center shrink-0">
        <p className={`text-[13px] select-none ${STATUS_COLOR[status]}`}>
          {t(`status.${status}`)}
        </p>
      </section>
      <span className="w-10 h-full flex items-center justify-center shrink-0">
        <ArrowRightFromLine size={13} />
      </span>
    </button>
  );
}

export default function Recents() {
  const t = useT();
  const opportunities = useOpportunitiesStore((s) => s.opportunities);
  const openDetail = useDrawerStore((s) => s.openDetail);
  const limit = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recent = opportunities
    .filter((o) => new Date(o.applied_at).getTime() >= limit)
    .slice(0, 6);

  return (
    <section className="w-full h-48 sm:h-56 shrink-0  flex flex-col gap-1 p-2 overflow-hidden">
      <div className="h-10 shrink-0 flex items-center gap-2 pl-2">
        <Clock size={14} />
        <p className="text-[13px] text-black">{t("recents.title")}</p>
        <p className="text-[10px] text-black pl-5">{t("recents.subtitle")}</p>
      </div>
      <div className="w-full flex flex-col gap-1 flex-1 min-h-0 pl-2 rounded-lg overflow-y-auto">
        {recent.map((opp, i) => (
          <RecentItem
            key={opp.id}
            index={i}
            label={opp.company_name}
            status={opp.status}
            appliedAt={opp.applied_at}
            onClick={() => openDetail(opp.id)}
          />
        ))}
        {recent.length === 0 && (
          <p className="pl-2 pt-2 text-[13px] text-neutral-500">
            {t("recents.empty")}
          </p>
        )}
      </div>
    </section>
  );
}
