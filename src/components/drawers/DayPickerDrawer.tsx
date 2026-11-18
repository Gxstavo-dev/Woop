import Drawer from "../drawer/Drawer";
import { useT, useLocale } from "../../i18n/useT";
import type { Opportunity, OpportunityStatus } from "../../db";

const STATUS_COLOR: Record<OpportunityStatus, string> = {
  pending: "text-amber-600",
  rejected: "text-red-500",
  hired: "text-green-600",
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
  const t = useT();
  const locale = useLocale();
  const title = date
    ? date.toLocaleDateString(locale, {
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
                  {t(`type.${opp.type}` as const)}
                  {opp.location ? ` · ${opp.location}` : ""}
                </p>
              </div>
              <span
                className={`shrink-0 text-[12px] ${STATUS_COLOR[opp.status]}`}
              >
                {t(`status.${opp.status}`)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Drawer>
  );
}
