import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRightToLine,
  BriefcaseBusiness,
  Search,
} from "lucide-react";
import Drawer from "../drawer/Drawer";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import type { Opportunity, OpportunityStatus } from "../../db";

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

export default function SearchCommand() {
  const { view, openDetail, close } = useDrawerStore();
  const open = view === "search";
  const { search, opportunities } = useOpportunitiesStore();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Opportunity[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults([]);
      setActiveIndex(0);
      return;
    }
    const recent = opportunities.slice(0, 6);
    setResults(recent);
    const t = setTimeout(async () => {
      const q = query.trim();
      setResults(q ? await search(q) : recent);
      setActiveIndex(0);
    }, 150);
    return () => clearTimeout(t);
  }, [open, query, opportunities, search]);

  const moveActive = useCallback(
    (delta: number) => {
      setActiveIndex((i) => {
        const next = (i + delta + results.length) % Math.max(results.length, 1);
        listRef.current
          ?.querySelector(`[data-index="${next}"]`)
          ?.scrollIntoView({ block: "nearest" });
        return next;
      });
    },
    [results.length],
  );

  const onInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      moveActive(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      moveActive(-1);
    } else if (e.key === "Enter" && results[activeIndex]) {
      openDetail(results[activeIndex].id);
    }
  };

  return (
    <Drawer open={open} onClose={close} variant="top" width={860} topOffset={155}>
      <div className="flex h-full flex-col">
        <div className="flex shrink-0 items-center gap-2 border-b border-neutral-200 px-4 py-3">
          <Search size={16} className="shrink-0 text-neutral-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder="Búsqueda"
            className="w-full bg-transparent text-sm outline-none placeholder:text-neutral-400"
          />
        </div>
        <ul ref={listRef} className="min-h-0 flex-1 overflow-y-auto py-1">
          {results.length === 0 && (
            <li className="px-4 py-3 text-[13px] text-neutral-400">
              {query.trim()
                ? `Sin resultados para «${query.trim()}»`
                : "Sin elementos"}
            </li>
          )}
          {results.map((opp, i) => (
            <li key={opp.id} data-index={i}>
              <button
                onClick={() => openDetail(opp.id)}
                onMouseEnter={() => setActiveIndex(i)}
                className={`flex h-[45px] w-full cursor-pointer items-center gap-3 px-4 text-left ${
                  i === activeIndex ? "bg-neutral-100" : ""
                }`}
              >
                <BriefcaseBusiness size={15} className="shrink-0 text-neutral-400" />
                <span className="min-w-0 flex-1 truncate text-[13px] text-neutral-900">
                  {opp.location ?? opp.company_name}
                  {opp.location && opp.company_name !== opp.location && (
                    <span className="text-neutral-500">
                      {" "}
                      · {opp.company_name}
                    </span>
                  )}
                </span>
                <span
                  className={`shrink-0 text-[12px] ${STATUS_COLOR[opp.status]}`}
                >
                  {STATUS_LABEL[opp.status]}
                </span>
                <ArrowRightToLine size={14} className="shrink-0 text-neutral-400" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Drawer>
  );
}
