import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  ChevronRight,
  Columns3,
  GitBranch,
  Home,
  List,
  Plus,
  Search,
  Settings,
  Store,
  Trash2,
  Wallet,
} from "lucide-react";
import { useDrawerStore } from "../store/useDrawerStore";
import { useOpportunitiesStore } from "../store/useOpportunities";
import { useToastStore } from "../store/useToastStore";
import { useLocale, useT } from "../i18n/useT";
import { compactMoney, relativeTime } from "../utils/time";
import TrafficLights from "./TrafficLights";
import type { FollowUpCandidate } from "../db";
import type { Opportunity } from "../db";
import type { TranslationKey } from "../i18n/translations";

interface NavItemProps {
  label: string;
  icon: LucideIcon;
  active: boolean;
  onClick: () => void;
  hint?: string;
}

function NavItem({ label, icon: Icon, active, onClick, hint }: NavItemProps) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`group flex h-7 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-[12px] transition-colors ${
        active
          ? "bg-neutral-100 font-medium text-neutral-900"
          : "text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900"
      }`}
    >
      <Icon
        size={13}
        strokeWidth={1.8}
        className={
          active
            ? "text-neutral-700"
            : "text-neutral-400 group-hover:text-neutral-600"
        }
      />
      <span className="min-w-0 flex-1 truncate text-left">{label}</span>
      {hint && <span className="keycap shrink-0">{hint}</span>}
    </button>
  );
}

function GroupLabel({
  label,
  collapsed,
  onToggle,
}: {
  label: string;
  collapsed?: boolean;
  onToggle?: () => void;
}) {
  if (!onToggle) {
    return (
      <div className="px-2 pb-1 pt-3 text-[10.5px] font-medium lowercase tracking-[0.01em] text-neutral-400">
        {label}
      </div>
    );
  }
  return (
    <button
      onClick={onToggle}
      aria-expanded={!collapsed}
      className="group/label flex w-full cursor-pointer items-center gap-0.5 px-2 pb-1 pt-3 text-left text-[10.5px] font-medium lowercase tracking-[0.01em] text-neutral-400 transition-colors hover:text-neutral-600"
    >
      <ChevronRight
        size={11}
        strokeWidth={2}
        className={`shrink-0 transition-transform ${collapsed ? "" : "rotate-90"}`}
      />
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </button>
  );
}

function OpportunityItem({
  opp,
  followUp,
  selected,
}: {
  opp: Opportunity;
  followUp?: FollowUpCandidate;
  selected: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const openDetail = useDrawerStore((s) => s.openDetail);
  const close = useDrawerStore((s) => s.close);
  const remove = useOpportunitiesStore((s) => s.remove);
  const restore = useOpportunitiesStore((s) => s.restore);
  const pushToast = useToastStore((s) => s.push);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const gesture = useRef<{
    x: number;
    y: number;
    pointerId: number;
    active: boolean;
  } | null>(null);
  const suppressClick = useRef(false);

  const lastTouch =
    followUp?.lastTouch ?? opp.status_changed_at ?? opp.applied_at;
  const subtitle = `${t(`status.${opp.status}` as TranslationKey)} · ${relativeTime(lastTouch, locale)}`;
  const salary =
    opp.salary_amount != null
      ? `+${compactMoney(opp.salary_amount, opp.salary_currency, locale)}`
      : null;

  const deleteOffer = async () => {
    const id = opp.id;
    try {
      await remove(id);
    } catch {
      setDragX(0);
      return;
    }
    if (selected) close();
    pushToast({
      message: t("trash.deleted", { name: opp.company_name }),
      actionLabel: t("trash.undo"),
      onAction: async () => {
        await restore(id);
      },
    });
  };

  const endGesture = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return;
    if (g.active) {
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 0);
      if (e.clientX - g.x <= -96) void deleteOffer();
      else setDragX(0);
      setDragging(false);
    }
    gesture.current = null;
  };

  return (
    <div className="relative overflow-hidden rounded-[10px]">
      <div
        aria-hidden="true"
        style={{ opacity: Math.min(1, Math.abs(dragX) / 56) }}
        className="absolute inset-y-0 right-0 flex items-center gap-1.5 bg-red-50 px-3 text-[10.5px] font-medium text-red-500"
      >
        <Trash2 size={12} strokeWidth={2} />
        {t("common.delete")}
      </div>
      <button
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          openDetail(opp.id);
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          gesture.current = {
            x: e.clientX,
            y: e.clientY,
            pointerId: e.pointerId,
            active: false,
          };
          suppressClick.current = false;
        }}
        onPointerMove={(e) => {
          const g = gesture.current;
          if (!g || g.pointerId !== e.pointerId) return;
          const dx = e.clientX - g.x;
          const dy = e.clientY - g.y;
          if (!g.active) {
            if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy)) return;
            g.active = true;
            setDragging(true);
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          e.preventDefault();
          setDragX(Math.max(-128, Math.min(0, dx)));
        }}
        onPointerUp={endGesture}
        onPointerCancel={() => {
          gesture.current = null;
          setDragging(false);
          setDragX(0);
        }}
        style={{ transform: `translateX(${dragX}px)` }}
        className={`group relative flex w-full touch-pan-y items-start gap-2.5 rounded-[10px] px-2 py-[7px] text-left ${
          dragging ? "" : "transition-transform duration-200"
        } ${selected ? "bg-neutral-100" : "bg-surface hover:bg-neutral-50"}`}
      >
        <span className="mt-[2px] flex w-[14px] shrink-0 justify-center">
          {followUp ? (
            <span className="mt-[4px] size-[7px] rounded-full bg-amber-500" />
          ) : (
            <GitBranch
              size={13}
              strokeWidth={1.8}
              className="mt-[1px] text-neutral-300"
            />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span
              className={`min-w-0 flex-1 truncate text-[12.5px] ${
                selected
                  ? "font-medium text-neutral-900"
                  : "font-medium text-neutral-700"
              }`}
            >
              {opp.company_name}
            </span>
            <span className="flex shrink-0 items-center gap-1">
              {salary && (
                <span
                  className="pill-add"
                  title={`${opp.salary_amount?.toLocaleString(locale)} ${opp.salary_currency}`}
                >
                  {salary}
                </span>
              )}
              {followUp && (
                <span
                  className="pill-del"
                  title={t("followUp.silentDays", {
                    days: followUp.daysSilent,
                  })}
                >
                  -{followUp.daysSilent}d
                </span>
              )}
            </span>
          </span>
          <span className="mt-0.5 block truncate text-[11px] text-neutral-400">
            {subtitle}
          </span>
        </span>
      </button>
    </div>
  );
}

export default function Nav() {
  const t = useT();
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>(
    () => {
      try {
        return JSON.parse(
          localStorage.getItem("woop:sidebar-collapsed") ?? "{}",
        ) as Record<string, boolean>;
      } catch {
        return {};
      }
    },
  );
  const toggleGroup = (key: string) =>
    setCollapsedGroups((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem("woop:sidebar-collapsed", JSON.stringify(next));
      } catch {}
      return next;
    });
  const {
    view,
    selectedOpportunityId,
    openCreate,
    openSearch,
    openSettings,
    openList,
    openBoard,
    openStats,
    openPayments,
    openStore,
    openTrash,
    close,
  } = useDrawerStore();
  const opportunities = useOpportunitiesStore((s) => s.opportunities);
  const followUps = useOpportunitiesStore((s) => s.followUps);

  const toggle = (target: string, open: () => void) =>
    view === target ? close() : open();

  const views: {
    key: string;
    label: string;
    icon: LucideIcon;
    hint?: string;
    open: () => void;
  }[] = [
    { key: "list", label: t("nav.all"), icon: List, open: openList },
    {
      key: "board",
      label: t("nav.board"),
      icon: Columns3,
      hint: "⌘B",
      open: openBoard,
    },
    {
      key: "stats",
      label: t("nav.stats"),
      icon: BarChart3,
      hint: "⌘I",
      open: openStats,
    },
    { key: "payments", label: t("nav.payments"), icon: Wallet, open: openPayments },
    { key: "store", label: t("right.store"), icon: Store, open: openStore },
  ];

  const followUpMap = new Map(followUps.map((f) => [f.opportunity.id, f]));
  const groups = [
    {
      key: "job",
      label: t("type.plural.job"),
      items: opportunities.filter((o) => o.type === "job"),
    },
    {
      key: "freelance",
      label: t("type.plural.freelance"),
      items: opportunities.filter((o) => o.type === "freelance"),
    },
  ];

  return (
    <nav className="flex h-full w-[280px] shrink-0 flex-col border-r border-line bg-surface">
      <div className="flex h-11 shrink-0 items-center gap-3 px-3">
        <TrafficLights />
        <button
          onClick={close}
          aria-current={view === "none" ? "page" : undefined}
          className={`ml-1 flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-1.5 text-[12px] transition-colors ${
            view === "none"
              ? "bg-neutral-100 font-medium text-neutral-900"
              : "text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900"
          }`}
        >
          <Home size={13} strokeWidth={1.8} />
          {t("nav.home")}
        </button>
        <span data-tauri-drag-region className="h-full flex-1" />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        <GroupLabel label={t("nav.views")} />
        <div className="flex flex-col gap-px">
          {views.map((item) => (
            <NavItem
              key={item.key}
              label={item.label}
              icon={item.icon}
              active={view === item.key}
              onClick={() => toggle(item.key, item.open)}
              hint={item.hint}
            />
          ))}
        </div>

        {groups.map((group) => {
          const collapsed = !!collapsedGroups[group.key];
          return (
            <div key={group.key}>
              <GroupLabel
                label={group.label}
                collapsed={collapsed}
                onToggle={() => toggleGroup(group.key)}
              />
              {!collapsed && (
                <div className="flex flex-col gap-px">
                  <button
                    onClick={() => toggle("create", openCreate)}
                    className="flex h-7 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-[11.5px] text-neutral-400 transition-colors hover:bg-neutral-50 hover:text-neutral-900"
                  >
                    <Plus size={13} strokeWidth={1.9} />
                    {t("nav.newOffer")}
                  </button>
                  {group.items.map((opp) => (
                    <OpportunityItem
                      key={opp.id}
                      opp={opp}
                      followUp={followUpMap.get(opp.id)}
                      selected={
                        view === "detail" &&
                        selectedOpportunityId === opp.id
                      }
                    />
                  ))}
                  {group.items.length === 0 && (
                    <p className="px-2 py-1 text-[11px] text-neutral-400">
                      {t("sidebar.empty")}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex shrink-0 items-center gap-1 border-t border-line px-2 py-1.5">
        <button
          onClick={() => toggle("search", openSearch)}
          className="flex h-7 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md px-2 text-[11.5px] text-neutral-500 transition-colors hover:bg-neutral-50 hover:text-neutral-900"
        >
          <Search size={13} strokeWidth={1.8} className="text-neutral-400" />
          <span className="flex-1 truncate text-left">{t("nav.search")}</span>
          <span className="keycap shrink-0">⌘K</span>
        </button>
        <button
          onClick={() => toggle("trash", openTrash)}
          className="icon-btn"
          aria-label={t("nav.trash")}
          title={t("nav.trash")}
        >
          <Trash2 size={14} strokeWidth={1.8} />
        </button>
        <button
          onClick={() => toggle("settings", openSettings)}
          className="icon-btn"
          aria-label={t("nav.settings")}
          title={t("nav.settings")}
        >
          <Settings size={14} strokeWidth={1.8} />
        </button>
      </div>
    </nav>
  );
}
