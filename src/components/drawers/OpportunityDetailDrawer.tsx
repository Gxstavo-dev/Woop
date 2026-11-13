import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { openUrl } from "@tauri-apps/plugin-opener";
import Drawer from "../drawer/Drawer";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import {
  getOpportunityById,
  type OpportunityFull,
  type OpportunityStatus,
  type SalaryPeriod,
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

const STATUS_DOT: Record<OpportunityStatus, string> = {
  pending: "bg-amber-500",
  rejected: "bg-red-500",
  hired: "bg-green-600",
};

const PERIOD_LABEL: Record<SalaryPeriod, string> = {
  hourly: "por hora",
  daily: "al día",
  weekly: "semanales",
  biweekly: "quincenales",
  monthly: "mensuales",
  project: "por proyecto",
};

const TYPE_LABEL = { job: "Oferta de trabajo", freelance: "Freelance" } as const;

export default function OpportunityDetailDrawer() {
  const { view, selectedOpportunityId, openCreate, close } = useDrawerStore();
  const open = view === "detail";
  const { update, remove } = useOpportunitiesStore();

  const [opp, setOpp] = useState<OpportunityFull | null>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!open || !selectedOpportunityId) {
      setOpp(null);
      setConfirming(false);
      return;
    }
    getOpportunityById(selectedOpportunityId).then(setOpp);
  }, [open, selectedOpportunityId]);

  const changeStatus = async (status: OpportunityStatus) => {
    if (!opp) return;
    await update({ id: opp.id, status });
    setOpp({ ...opp, status });
  };

  const handleDelete = async () => {
    if (!opp) return;
    if (!confirming) {
      setConfirming(true);
      return;
    }
    await remove(opp.id);
    close();
  };

  return (
    <Drawer
      open={open}
      onClose={close}
      variant="center"
      width={860}
      title={opp ? `Información de la ${TYPE_LABEL[opp.type]}` : ""}
    >
      {opp && (
        <div className="flex flex-col p-6">
          <div className="flex flex-col gap-2 pl-6 lg:pl-24">
            {opp.source_url && (
              <button
                onClick={() => openUrl(opp.source_url!)}
                className="w-fit max-w-full cursor-pointer truncate text-[13px] text-blue-600 hover:text-blue-700 hover:underline"
              >
                {opp.source_url}
              </button>
            )}
            {opp.location && (
              <p className="text-[13px] text-neutral-900">{opp.location}</p>
            )}
            {opp.salary_amount != null && (
              <p className="text-[13px] text-neutral-500">
                ${opp.salary_amount.toFixed(2)}{" "}
                {PERIOD_LABEL[opp.salary_period]}
              </p>
            )}
          </div>

          {opp.benefits.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-1.5 pl-6 lg:pl-24">
              {opp.benefits.map((b) => (
                <span key={b.id} className="text-[13px] text-blue-600">
                  {b.name}
                </span>
              ))}
            </div>
          )}

          {opp.requirements.length > 0 && (
            <div className="mt-5 pl-6 lg:pl-24">
              <p className="mb-2 text-[12px] font-medium text-neutral-500">
                Requisitos
              </p>
              <ol className="list-decimal space-y-1 pl-4 text-[13px] leading-relaxed text-neutral-900 marker:text-neutral-400">
                {opp.requirements.map((r) => (
                  <li key={r.id}>{r.text}</li>
                ))}
              </ol>
            </div>
          )}

          <div className="mt-6 flex items-center gap-3 border-t border-neutral-100 pt-4">
            <div className="relative">
              <select
                value={opp.status}
                onChange={(e) =>
                  changeStatus(e.target.value as OpportunityStatus)
                }
                aria-label="Estado de la oferta"
                className={`h-8 w-36 cursor-pointer appearance-none rounded-lg border border-neutral-200 bg-white pl-6 pr-8 text-[13px] font-medium outline-none transition-colors hover:border-neutral-300 focus:border-neutral-400 ${STATUS_COLOR[opp.status]}`}
              >
                {(Object.keys(STATUS_LABEL) as OpportunityStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
              <span
                className={`pointer-events-none absolute left-3 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full ${STATUS_DOT[opp.status]}`}
              />
              <ChevronDown
                size={13}
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400"
              />
            </div>
            <button
              onClick={() => openCreate(opp.id)}
              className="cursor-pointer rounded-lg px-3 py-1.5 text-[13px] text-neutral-600 transition-colors hover:bg-neutral-100"
            >
              Editar
            </button>
            <button
              onClick={handleDelete}
              className={`ml-auto cursor-pointer rounded-lg px-3 py-1.5 text-[13px] transition-colors ${
                confirming
                  ? "bg-red-50 font-medium text-red-500"
                  : "text-neutral-500 hover:bg-neutral-100 hover:text-red-500"
              }`}
            >
              {confirming ? "¿Confirmar eliminación?" : "Eliminar"}
            </button>
          </div>
        </div>
      )}
    </Drawer>
  );
}
