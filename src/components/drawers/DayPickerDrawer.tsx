import { X } from "lucide-react";
import { useT, useLocale } from "../../i18n/useT";
import { statusMeta } from "../../domain/status";
import type { Opportunity } from "../../db";

interface DayPickerDrawerProps {
  open: boolean;
  onClose: () => void;
  date: Date | null;
  opportunities: Opportunity[];
  onSelect: (opp: Opportunity) => void;
}

/** Popover inline con las ofertas de un día del calendario. */
export default function DayPickerDrawer({
  open,
  onClose,
  date,
  opportunities,
  onSelect,
}: DayPickerDrawerProps) {
  const t = useT();
  const locale = useLocale();
  if (!open || !date) return null;
  const title = date.toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="absolute inset-x-3 bottom-3 z-20 flex max-h-56 flex-col overflow-hidden rounded-[14px] border border-line bg-white shadow-pop">
      <header className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2">
        <p className="min-w-0 flex-1 truncate text-[12px] font-medium capitalize">
          {title}
        </p>
        <button
          onClick={onClose}
          aria-label={t("common.close")}
          className="icon-btn size-6"
        >
          <X size={13} />
        </button>
      </header>
      <ul className="min-h-0 flex-1 overflow-y-auto px-3 py-1">
        {opportunities.map((opp) => (
          <li key={opp.id} className="border-b border-line/60 last:border-b-0">
            <button
              onClick={() => onSelect(opp)}
              className="group flex w-full cursor-pointer items-center gap-3 py-2.5 text-left"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] leading-tight text-neutral-900">
                  {opp.company_name}
                </p>
                <p className="mt-0.5 truncate text-[10.5px] text-neutral-400">
                  {t(`type.${opp.type}` as const)}
                  {opp.location ? ` · ${opp.location}` : ""}
                </p>
              </div>
              <span
                className={`shrink-0 text-[10.5px] font-medium ${statusMeta(opp.status).textClass}`}
              >
                {t(`status.${opp.status}`)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
