import { ArrowRightFromLine, Clock } from "lucide-react";
import { useOpportunitiesStore } from "../store/useOpportunities";
import { useDrawerStore } from "../store/useDrawerStore";
import type { OpportunityStatus } from "../db";

type status = "Pendiente" | "Contratado" | "Rechazado";

const STATUS_LABEL: Record<OpportunityStatus, status> = {
  pending: "Pendiente",
  hired: "Contratado",
  rejected: "Rechazado",
};

interface RecentItemTypes {
  label: string;
  status: status;
  index: number;
  onClick?: () => void;
}

function RecentItem({ label, status, index, onClick }: RecentItemTypes) {
  return (
    <button
      className="w-full h-10 flex items-center gap-2 cursor-pointer rounded-lg hover:bg-neutral-100"
      key={index}
      onClick={onClick}
    >
      <section className="h-full flex-1 flex items-center gap-2 min-w-0">
        <Clock size={13} color="black" className="shrink-0" />
        <p className="text-[13px] select-none truncate">{label}</p>
      </section>
      <section className="w-30 h-full flex items-center justify-center shrink-0">
        <p
          className={`text-[13px] select-none
            ${status == "Pendiente" && "text-yellow-500"}
            ${status == "Contratado" && "text-green-500"}
            ${status == "Rechazado" && "text-red-500"}
            `}
        >
          {status}
        </p>
      </section>
      <span className="w-10 h-full flex items-center justify-center shrink-0">
        <ArrowRightFromLine size={13} color="black" />
      </span>
    </button>
  );
}

export default function Recents() {
  const opportunities = useOpportunitiesStore((s) => s.opportunities);
  const openDetail = useDrawerStore((s) => s.openDetail);
  const limit = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recent = opportunities
    .filter((o) => new Date(o.applied_at).getTime() >= limit)
    .slice(0, 6);

  return (
    <section className="w-full h-48 sm:h-56 shrink-0 bg-white flex flex-col gap-1 p-2 overflow-hidden">
      <div className="h-10 shrink-0 flex items-center gap-2 pl-2">
        <Clock size={14} color="black" />
        <p className="text-[13px] text-black">Recientes</p>
        <p className="text-[10px] text-black pl-5">De los ultimos 7 dias</p>
      </div>
      <div className="w-full flex flex-col gap-1 flex-1 min-h-0 pl-2 rounded-lg overflow-y-auto">
        {recent.map((opp, i) => (
          <RecentItem
            key={opp.id}
            index={i}
            label={opp.company_name}
            status={STATUS_LABEL[opp.status]}
            onClick={() => openDetail(opp.id)}
          />
        ))}
        {recent.length === 0 && (
          <p className="pl-2 pt-2 text-[13px] text-neutral-500">
            Sin oportunidades recientes
          </p>
        )}
      </div>
    </section>
  );
}
