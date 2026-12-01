import { ArrowRightFromLine, Clock } from "lucide-react";
import { useOpportunitiesStore } from "../store/useOpportunities";
import { useDrawerStore } from "../store/useDrawerStore";
import { useT, useLocale } from "../i18n/useT";
import type { OpportunityStatus } from "../db";

const STATUS_COLOR: Record<OpportunityStatus, string> = {
  pending: "text-yellow-500",
  hired: "text-green-500",
  rejected: "text-red-500",
};

const STATUS_DOT: Record<OpportunityStatus, string> = {
  pending: "bg-yellow-500",
  hired: "bg-green-500",
  rejected: "bg-red-500",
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

function recentItems(opportunities: ReturnType<typeof useOpportunitiesStore.getState>["opportunities"]) {
  const limit = Date.now() - 7 * 24 * 60 * 60 * 1000;
  return opportunities
    .filter((o) => new Date(o.applied_at).getTime() >= limit)
    .slice(0, 6);
}

function TableVariant() {
  const t = useT();
  const locale = useLocale();
  const opportunities = useOpportunitiesStore((s) => s.opportunities);
  const openDetail = useDrawerStore((s) => s.openDetail);
  const recent = recentItems(opportunities);

  return (
    <section className="w-full h-48 sm:h-56 shrink-0 flex flex-col p-2 overflow-hidden">
      <div className="h-10 shrink-0 flex items-center gap-2 pl-2">
        <Clock size={14} />
        <p className="text-[13px] text-black">{t("recents.title")}</p>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto rounded-lg">
        <table className="w-full text-[12px]">
          <thead className="sticky top-0 bg-app">
            <tr className="text-left text-neutral-400">
              <th className="pl-3 py-1.5 font-normal">{t("recents.colCompany")}</th>
              <th className="py-1.5 font-normal">{t("recents.colDate")}</th>
              <th className="py-1.5 pr-3 font-normal text-right">{t("recents.colStatus")}</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((o) => (
              <tr
                key={o.id}
                onClick={() => openDetail(o.id)}
                className="cursor-pointer border-t border-neutral-100 hover:bg-neutral-50"
              >
                <td className="pl-3 py-2 font-medium text-neutral-900 truncate max-w-40">
                  {o.company_name}
                </td>
                <td className="py-2 text-neutral-500 whitespace-nowrap">
                  {new Date(o.applied_at).toLocaleDateString(locale, {
                    day: "numeric",
                    month: "short",
                  })}
                </td>
                <td className={`py-2 pr-3 text-right ${STATUS_COLOR[o.status]}`}>
                  {t(`status.${o.status}`)}
                </td>
              </tr>
            ))}
            {recent.length === 0 && (
              <tr>
                <td colSpan={3} className="py-3 pl-3 text-neutral-500">
                  {t("recents.empty")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function DotsVariant() {
  const t = useT();
  const opportunities = useOpportunitiesStore((s) => s.opportunities);
  const openDetail = useDrawerStore((s) => s.openDetail);
  const recent = recentItems(opportunities);
  // agrupa por día: cada fila = un día, dots = ofertas de ese día
  const byDay = new Map<string, typeof recent>();
  for (const o of recent) {
    const d = new Date(o.applied_at).toDateString();
    byDay.set(d, [...(byDay.get(d) ?? []), o]);
  }
  const days = [...byDay.entries()].slice(0, 7);

  return (
    <section className="w-full h-48 sm:h-56 shrink-0 flex flex-col p-2 overflow-hidden">
      <div className="h-10 shrink-0 flex items-center gap-2 pl-2">
        <Clock size={14} />
        <p className="text-[13px] text-black">{t("recents.title")}</p>
      </div>
      <div className="flex-1 min-h-0 flex flex-col justify-center gap-2.5 pl-2">
        {days.map(([day, opps]) => (
          <div key={day} className="flex items-center gap-2">
            <span className="w-14 shrink-0 text-[10px] text-neutral-400">
              {new Date(day).toLocaleDateString(undefined, {
                day: "numeric",
                month: "short",
              })}
            </span>
            <div className="flex items-center gap-1.5">
              {opps.map((o) => (
                <button
                  key={o.id}
                  title={`${o.company_name} — ${t(`status.${o.status}`)}`}
                  onClick={() => openDetail(o.id)}
                  className={`size-3.5 cursor-pointer rounded-full ${STATUS_DOT[o.status]} hover:scale-125 transition-transform`}
                />
              ))}
            </div>
          </div>
        ))}
        {days.length === 0 && (
          <p className="pl-2 text-[13px] text-neutral-500">{t("recents.empty")}</p>
        )}
      </div>
    </section>
  );
}

export default function Recents({ variant = "list" }: { variant?: string }) {
  const t = useT();
  const opportunities = useOpportunitiesStore((s) => s.opportunities);
  const openDetail = useDrawerStore((s) => s.openDetail);
  const recent = recentItems(opportunities);

  if (variant === "table") return <TableVariant />;
  if (variant === "dots") return <DotsVariant />;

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
