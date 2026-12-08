import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Search } from "lucide-react";
import Drawer from "../drawer/Drawer";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import { useT, useLocale } from "../../i18n/useT";
import {
  OPPORTUNITY_STATUSES,
  STATUS_ORDER,
  statusIndex,
  statusMeta,
  type OpportunityStatus,
} from "../../domain/status";
import type { Opportunity, OpportunityType, SalaryPeriod } from "../../db";
import OpportunityFilters from "../filters/OpportunityFilters";
import FavoriteStar from "../detail/FavoriteStar";
import DuplicateButton from "../detail/DuplicateButton";
import CompareCheckbox, { CompareButton } from "../filters/CompareCheckbox";

const DAY_MS = 24 * 60 * 60 * 1000;

function daysInStage(opp: Opportunity): number {
  const ref = opp.status_changed_at ?? opp.updated_at;
  return Math.max(0, Math.floor((Date.now() - new Date(ref).getTime()) / DAY_MS));
}

export function ViewToggle() {
  const t = useT();
  const { view, openList, openBoard } = useDrawerStore();
  const base =
    "cursor-pointer rounded-md px-2.5 py-1 text-[12px] transition-colors";
  return (
    <div className="flex items-center gap-0.5 rounded-lg border border-neutral-200 p-0.5">
      <button
        onClick={() => view !== "list" && openList()}
        className={`${base} ${
          view === "list" ? "bg-neutral-900 text-white" : "text-neutral-500 hover:bg-neutral-100"
        }`}
      >
        {t("kanban.viewList")}
      </button>
      <button
        onClick={() => view !== "board" && openBoard()}
        className={`${base} ${
          view === "board" ? "bg-neutral-900 text-white" : "text-neutral-500 hover:bg-neutral-100"
        }`}
      >
        {t("kanban.viewBoard")}
      </button>
    </div>
  );
}

interface CardProps {
  opp: Opportunity;
  selected: boolean;
  onSelect: () => void;
  onMove: (dir: -1 | 1) => void;
  onOpen: () => void;
}

function KanbanCard({ opp, selected, onSelect, onMove, onOpen }: CardProps) {
  const t = useT();
  const locale = useLocale();
  const update = useOpportunitiesStore((s) => s.update);
  const meta = statusMeta(opp.status);
  const salary =
    opp.salary_amount != null
      ? `$${opp.salary_amount.toLocaleString(locale)} ${t(`period.${opp.salary_period}` as `period.${SalaryPeriod}`)}`
      : null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!selected) {
      if (e.key === "Enter") {
        e.preventDefault();
        onSelect();
      }
      return;
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      onMove(e.key === "ArrowLeft" ? -1 : 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      onOpen();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onSelect(); // deselecciona
    }
  };

  return (
    <li
      data-esc-keep
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`${opp.company_name} — ${t(`status.${opp.status}`)}`}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/woop-opp", opp.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={onOpen}
      onKeyDown={onKeyDown}
      className={`cursor-grab rounded-xl border bg-white p-3 outline-none transition-shadow active:cursor-grabbing ${
        selected
          ? "border-blue-600 ring-2 ring-blue-600/30"
          : "border-neutral-200 hover:border-neutral-300 hover:shadow-sm"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <CompareCheckbox id={opp.id} />
        <p className="min-w-0 flex-1 truncate text-[13px] font-medium text-neutral-900">
          {opp.company_name}
        </p>
        <FavoriteStar
          filled={!!opp.is_favorite}
          onToggle={() =>
            void update({ id: opp.id, is_favorite: !opp.is_favorite })
          }
        />
        <DuplicateButton id={opp.id} />
        <span
          className={`h-2 w-2 shrink-0 rounded-full ${meta.dotClass}`}
          title={t(`status.${opp.status}`)}
        />
      </div>
      <p className="mt-0.5 truncate text-[12px] text-neutral-500">
        {t(`type.${opp.type}` as `type.${OpportunityType}`)}
        {salary ? ` · ${salary}` : ""}
      </p>
      {opp.location && (
        <p className="mt-0.5 truncate text-[12px] text-neutral-400">
          {opp.location}
        </p>
      )}
      <div className="mt-2 flex items-center justify-between text-[11px] text-neutral-400">
        <span>
          {t("kanban.daysInStage", { days: daysInStage(opp) })}
        </span>
        <span>{new Date(opp.status_changed_at ?? opp.updated_at).toLocaleDateString(locale)}</span>
      </div>
    </li>
  );
}

export default function KanbanDrawer() {
  const t = useT();
  const { view, openDetail, close } = useDrawerStore();
  const open = view === "board";
  const opportunities = useOpportunitiesStore((s) => s.opportunities);
  const oppTagIds = useOpportunitiesStore((s) => s.oppTagIds);
  const setStatus = useOpportunitiesStore((s) => s.setStatus);

  const [typeFilter, setTypeFilter] = useState<OpportunityType | "all">("all");
  const [tagId, setTagId] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Set<OpportunityStatus>>(
    () => new Set(OPPORTUNITY_STATUSES.filter((s) => s.isFinal).map((s) => s.id)),
  );
  const [overStatus, setOverStatus] = useState<OpportunityStatus | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return opportunities.filter((o) => {
      if (typeFilter !== "all" && o.type !== typeFilter) return false;
      if (favoritesOnly && !o.is_favorite) return false;
      if (tagId && !(oppTagIds[o.id] ?? []).includes(tagId)) return false;
      if (!q) return true;
      return (
        o.company_name.toLowerCase().includes(q) ||
        (o.location ?? "").toLowerCase().includes(q)
      );
    });
  }, [opportunities, oppTagIds, typeFilter, favoritesOnly, tagId, query]);

  const byStatus = useMemo(() => {
    const map = new Map<OpportunityStatus, Opportunity[]>();
    for (const s of STATUS_ORDER) map.set(s, []);
    for (const o of filtered) map.get(o.status)?.push(o);
    return map;
  }, [filtered]);

  const moveTo = async (id: string, status: OpportunityStatus) => {
    const opp = opportunities.find((o) => o.id === id);
    if (!opp || opp.status === status) return;
    await setStatus(id, status).catch(() => {});
    setAnnounce(t("kanban.movedTo", { status: t(`status.${status}`) }));
  };

  const moveBy = (id: string, dir: -1 | 1) => {
    const opp = opportunities.find((o) => o.id === id);
    if (!opp) return;
    const next = STATUS_ORDER[statusIndex(opp.status) + dir];
    if (next) void moveTo(id, next);
  };

  const toggleCollapsed = (s: OpportunityStatus) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(s)) next.delete(s);
      else next.add(s);
      return next;
    });

  const typeChip = (value: OpportunityType | "all", label: string) => (
    <button
      key={value}
      onClick={() => setTypeFilter(value)}
      className={`cursor-pointer rounded-full px-2.5 py-1 text-[12px] transition-colors ${
        typeFilter === value
          ? "bg-neutral-900 text-white"
          : "text-neutral-500 hover:bg-neutral-100"
      }`}
    >
      {label}
    </button>
  );

  return (
    <Drawer
      open={open}
      onClose={close}
      variant="center"
      width={1240}
      title={t("nav.board")}
      className="h-[85vh]"
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-neutral-100 px-4 py-2">
          <ViewToggle />
          <div className="flex items-center gap-1">
            {typeChip("all", t("statusPlural.all"))}
            {typeChip("job", t("type.job"))}
            {typeChip("freelance", t("type.freelance"))}
          </div>
          <OpportunityFilters
            tagId={tagId}
            favoritesOnly={favoritesOnly}
            onTagChange={setTagId}
            onFavoritesChange={setFavoritesOnly}
          />
          <CompareButton />
          <label className="ml-auto flex items-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 py-1">
            <Search size={13} className="text-neutral-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("kanban.searchPlaceholder")}
              className="w-44 bg-transparent text-[12px] outline-none placeholder:text-neutral-400"
            />
          </label>
        </div>

        <div
          className="flex min-h-0 flex-1 gap-2 overflow-x-auto p-3"
          role="list"
          aria-label={t("nav.board")}
        >
          {OPPORTUNITY_STATUSES.map((meta) => {
            const items = byStatus.get(meta.id) ?? [];
            const isCollapsed = collapsed.has(meta.id);
            return (
              <section
                key={meta.id}
                aria-label={t(`statusPlural.${meta.id}`)}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  setOverStatus(meta.id);
                }}
                onDragLeave={() => setOverStatus((s) => (s === meta.id ? null : s))}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData("text/woop-opp");
                  setOverStatus(null);
                  if (id) void moveTo(id, meta.id);
                }}
                className={`flex shrink-0 flex-col rounded-xl transition-colors ${
                  isCollapsed ? "w-11" : "w-60"
                } ${overStatus === meta.id ? "bg-blue-50 ring-2 ring-blue-600/40" : "bg-neutral-50"}`}
              >
                <header className="flex shrink-0 items-center gap-1.5 px-2 py-2">
                  <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                  {!isCollapsed && (
                    <>
                      <h3 className="min-w-0 flex-1 truncate text-[12px] font-medium text-neutral-700">
                        {t(`statusPlural.${meta.id}`)}
                      </h3>
                      <span className="text-[11px] text-neutral-400">{items.length}</span>
                    </>
                  )}
                  {isCollapsed && (
                    <span className="text-[11px] text-neutral-400">{items.length}</span>
                  )}
                  <button
                    onClick={() => toggleCollapsed(meta.id)}
                    aria-label={t(isCollapsed ? "kanban.expand" : "kanban.collapse")}
                    title={t(isCollapsed ? "kanban.expand" : "kanban.collapse")}
                    className="cursor-pointer rounded p-0.5 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-700"
                  >
                    {isCollapsed ? (
                      <ChevronRight size={13} />
                    ) : (
                      <ChevronDown size={13} />
                    )}
                  </button>
                </header>
                {!isCollapsed && (
                  <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2">
                    {items.map((opp) => (
                      <KanbanCard
                        key={opp.id}
                        opp={opp}
                        selected={selectedId === opp.id}
                        onSelect={() =>
                          setSelectedId((s) => (s === opp.id ? null : opp.id))
                        }
                        onMove={(dir) => moveBy(opp.id, dir)}
                        onOpen={() => openDetail(opp.id)}
                      />
                    ))}
                    {items.length === 0 && (
                      <li className="rounded-lg border border-dashed border-neutral-200 px-2 py-4 text-center text-[11px] text-neutral-400">
                        {t("kanban.empty")}
                      </li>
                    )}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
        <p className="sr-only" role="status" aria-live="polite">
          {announce}
        </p>
      </div>
    </Drawer>
  );
}
