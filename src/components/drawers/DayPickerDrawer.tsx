import Drawer from "../drawer/Drawer";
import type { Opportunity, OpportunityStatus, OpportunityType } from "../../db";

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

interface DayPickerDrawerProps {
  open: boolean;
  onClose: () => void;
  date: Date | null;
  opportunities: Opportunity[];
  onSelect: (opp: Opportunity) => void;
}

export default function DayPickerDrawer({
  open,
  onClose,
  date,
  opportunities,
  onSelect,
}: DayPickerDrawerProps) {
  const title = date
    ? date.toLocaleDateString("es-MX", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  return (
    <Drawer
      open={open}
      onClose={onClose}
      variant="center"
      width={400}
      title={title}
    >
      <ul className="flex flex-col p-2">
        {opportunities.map((opp) => (
          <li key={opp.id}>
            <button
              onClick={() => onSelect(opp)}
              className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-neutral-100"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium text-neutral-900">
                  {opp.company_name}
                </p>
                <p className="truncate text-[12px] text-neutral-500">
                  {TYPE_LABEL[opp.type]}
                  {opp.location ? ` · ${opp.location}` : ""}
                </p>
              </div>
              <span
                className={`shrink-0 text-[12px] ${STATUS_COLOR[opp.status]}`}
              >
                {STATUS_LABEL[opp.status]}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Drawer>
  );
}
