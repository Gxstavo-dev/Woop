import { useMemo, useState } from "react";
import { ArrowRightToLine, BriefcaseBusiness } from "lucide-react";
import Drawer from "../drawer/Drawer";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import type {
  Opportunity,
  OpportunityStatus,
  OpportunityType,
} from "../../db";

const STATUS_LABEL: Record<OpportunityStatus, string> = {
  pending: "Pendiente",
  rejected: "Rechazado",
  hired: "Contratado",
};

const STATUS_COLOR: Record<OpportunityStatus, string> = {
  pending: "text-amber-600",
  rejected: "text-red-500",
  hired: "text-green-600",
};

const TYPE_LABEL: Record<OpportunityType, string> = {
  job: "Trabajo",
  freelance: "Freelance",
};

const PERIOD_LABEL = {
  hourly: "hora",
  daily: "día",
  weekly: "semana",
  biweekly: "quincena",
  monthly: "mes",
  project: "proyecto",
} as const;

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const FILTERS: { value: OpportunityStatus | "all"; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "pending", label: "Pendientes" },
  { value: "hired", label: "Contratadas" },
  { value: "rejected", label: "Rechazadas" },
];

export default function OpportunitiesListDrawer() {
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

  return (
    <Drawer
      open={open}
      onClose={close}
      variant="center"
      width={640}
      className="h-[70vh]"
      title={`Todas las oportunidades (${filtered.length})`}
    >
      <div className="flex shrink-0 items-center gap-1 border-b border-neutral-100 px-4 py-2">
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
            {f.label}
          </button>
        ))}
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto p-2">
        {filtered.length === 0 && (
          <li className="px-3 py-6 text-center text-[13px] text-neutral-400">
            No hay oportunidades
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
                  {TYPE_LABEL[opp.type]}
                  {opp.location ? ` · ${opp.location}` : ""}
                  {opp.salary_amount != null &&
                    ` · $${opp.salary_amount.toLocaleString("es-MX")} ${PERIOD_LABEL[opp.salary_period]}`}
                </p>
              </div>
              <span className="shrink-0 text-[12px] text-neutral-400">
                {formatDate(opp.applied_at)}
              </span>
              <span
                className={`w-20 shrink-0 text-right text-[12px] ${STATUS_COLOR[opp.status]}`}
              >
                {STATUS_LABEL[opp.status]}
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
