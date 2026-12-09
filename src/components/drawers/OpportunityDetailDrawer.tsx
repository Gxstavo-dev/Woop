import { useCallback, useEffect, useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { Check, ChevronRight, Sparkles } from "lucide-react";
import View from "../../ui/View";
import DropdownSelect from "../fields/DropdownSelect";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import { useToastStore } from "../../store/useToastStore";
import { useLocale, useT } from "../../i18n/useT";
import {
  addActivity,
  getOpportunityById,
  listActivity,
  type ActivityEntry,
  type OpportunityFull,
  type OpportunityStatus,
  type SalaryPeriod,
} from "../../db";
import { OPPORTUNITY_STATUSES, statusMeta } from "../../domain/status";
import { relativeTime } from "../../utils/time";
import type { TranslationKey } from "../../i18n/translations";
import FavoriteStar from "../detail/FavoriteStar";
import TagsEditor from "../detail/TagsEditor";
import HistoryTab from "../detail/HistoryTab";
import ContactsTab from "../detail/ContactsTab";
import AttachmentsTab from "../detail/AttachmentsTab";
import EventsTab from "../detail/EventsTab";
import FreelancePanel from "../detail/FreelancePanel";

type Tab = "summary" | "history" | "contacts" | "attachments" | "events";

const TABS: Tab[] = ["summary", "history", "contacts", "attachments", "events"];

export default function OpportunityDetailDrawer() {
  const t = useT();
  const locale = useLocale();
  const { selectedOpportunityId, openCreate, openDetail, close } = useDrawerStore();
  const { update, remove, restore, refresh, duplicate } = useOpportunitiesStore();
  const pushToast = useToastStore((s) => s.push);
  // is_favorite puede cambiar desde fuera (Ctrl+D, lista, kanban): leerlo del store.
  const storeFavorite = useOpportunitiesStore((s) =>
    s.opportunities.find((o) => o.id === selectedOpportunityId)?.is_favorite,
  );

  const [opp, setOpp] = useState<OpportunityFull | null>(null);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [tab, setTab] = useState<Tab>("summary");
  const [note, setNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const reload = useCallback(async () => {
    if (!selectedOpportunityId) return;
    const [full, acts] = await Promise.all([
      getOpportunityById(selectedOpportunityId).catch(() => null),
      listActivity(selectedOpportunityId).catch(() => []),
    ]);
    const fallback = useOpportunitiesStore
      .getState()
      .opportunities.find((o) => o.id === selectedOpportunityId);
    setOpp(
      full ??
        (fallback
          ? { ...fallback, benefits: [], requirements: [], tags: [] }
          : null),
    );
    setActivity(acts);
  }, [selectedOpportunityId]);

  useEffect(() => {
    if (!selectedOpportunityId) {
      setOpp(null);
      setActivity([]);
      setConfirming(false);
      setTab("summary");
      setNote("");
      return;
    }
    void reload();
  }, [selectedOpportunityId, reload]);

  const changeStatus = async (status: OpportunityStatus) => {
    if (!opp) return;
    await update({ id: opp.id, status });
    await reload();
  };

  const toggleFavorite = async () => {
    if (!opp) return;
    const current = storeFavorite ?? opp.is_favorite;
    await update({ id: opp.id, is_favorite: !current });
    await reload();
  };

  const addNote = async () => {
    if (!opp || !note.trim() || savingNote) return;
    setSavingNote(true);
    try {
      await addActivity({
        opportunity_id: opp.id,
        kind: "note",
        body: note.trim(),
        occurred_at: new Date().toISOString(),
      });
      setNote("");
      await reload();
      await refresh();
    } finally {
      setSavingNote(false);
    }
  };

  const handleDelete = async () => {
    if (!opp) return;
    if (!confirming) {
      setConfirming(true);
      return;
    }
    const deletedId = opp.id;
    await remove(deletedId);
    close();
    pushToast({
      message: t("trash.deleted", { name: opp.company_name }),
      actionLabel: t("trash.undo"),
      onAction: async () => {
        await restore(deletedId);
      },
    });
  };

  const handleDuplicate = async () => {
    if (!opp) return;
    const newId = await duplicate(opp.id, t("detail.copySuffix"));
    openDetail(newId);
  };

  const onTagsChanged = async () => {
    await reload();
    await refresh();
  };

  const salaryText =
    opp?.salary_amount != null
      ? `${opp.salary_amount.toLocaleString(locale)} ${opp.salary_currency} / ${t(
          `period.${opp.salary_period}` as `period.${SalaryPeriod}`,
        )}`
      : null;

  return (
    <View title={opp?.company_name ?? ""} onClose={close}>
      {opp && (
        <div className="flex h-full min-h-0 flex-col">
          <div className="flex shrink-0 items-center gap-0.5 border-b border-line px-3">
            {TABS.map((key) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`-mb-px cursor-pointer border-b-2 px-2.5 py-2 text-[11.5px] transition-colors ${
                  tab === key
                    ? "border-neutral-900 font-medium text-neutral-900"
                    : "border-transparent text-neutral-500 hover:text-neutral-700"
                }`}
              >
                {t(`detail.tab.${key}`)}
              </button>
            ))}
            <span className="ml-auto pb-1">
              <FavoriteStar
                filled={!!(storeFavorite ?? opp.is_favorite)}
                onToggle={() => void toggleFavorite()}
                className="text-[15px]"
              />
            </span>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-6">
            {tab === "summary" && (
              <div className="mx-auto flex w-full max-w-[600px] flex-col gap-6 py-2">
                <div className="flex flex-col items-center gap-1 text-center">
                  <p className="text-[13px] leading-relaxed text-neutral-700">
                    {[t(`type.${opp.type}`), opp.location, salaryText]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {opp.source_url && (
                    <button
                      onClick={() => openUrl(opp.source_url!)}
                      className="max-w-full cursor-pointer truncate text-[11px] text-blue-600 hover:underline"
                    >
                      {opp.source_url}
                    </button>
                  )}
                  <p className="text-[10.5px] text-neutral-400">
                    {t("detail.appliedAgo", {
                      time: relativeTime(opp.applied_at, locale),
                    })}
                    {activity.length > 0 &&
                      ` · ${t("detail.activityCount", { count: activity.length })}`}
                  </p>
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-1 text-[12px] font-medium text-neutral-700">
                    <ChevronRight
                      size={12}
                      strokeWidth={2}
                      className="text-neutral-400"
                    />
                    {t("detail.recentActivity")}
                  </div>
                  <div className="flex flex-col pl-[18px]">
                    {activity.length === 0 && (
                      <p className="text-[12px] text-neutral-400">
                        {t("detail.noActivity")}
                      </p>
                    )}
                    {activity.slice(0, 3).map((a) => (
                      <div
                        key={a.id}
                        className="flex items-baseline gap-2 py-0.5"
                      >
                        <span className="min-w-0 flex-1 truncate text-[12px] text-neutral-600">
                          {a.kind === "status_change"
                            ? t("history.statusChange")
                            : a.body ||
                              t(`history.kind.${a.kind}` as TranslationKey)}
                        </span>
                        <span className="shrink-0 text-[10px] text-neutral-400">
                          {relativeTime(a.occurred_at, locale)}
                        </span>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={() => setTab("history")}
                    className="ml-[18px] mt-0.5 w-fit cursor-pointer text-[11px] text-neutral-400 transition-colors hover:text-neutral-700"
                  >
                    {t("detail.viewHistory")} →
                  </button>
                </div>

                <TagsEditor
                  opportunityId={opp.id}
                  onChanged={() => void onTagsChanged()}
                />

                {opp.type === "freelance" ? (
                  <FreelancePanel opportunityId={opp.id} />
                ) : (
                  opp.benefits.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {opp.benefits.map((b) => (
                        <span
                          key={b.id}
                          className="rounded-md bg-neutral-100 px-2 py-1 text-[11px] text-neutral-600"
                        >
                          {b.name}
                        </span>
                      ))}
                    </div>
                  )
                )}

                {opp.requirements.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <p className="text-[11px] font-medium text-neutral-500">
                      {t("detail.requirements")}
                    </p>
                    {opp.requirements.map((r) => (
                      <div key={r.id} className="flex items-start gap-2">
                        <Check
                          size={12}
                          strokeWidth={2}
                          className="mt-[3px] shrink-0 text-neutral-300"
                        />
                        <span className="text-[12.5px] leading-relaxed text-neutral-700">
                          {r.text}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {opp.notes && (
                  <div className="flex flex-col gap-1">
                    <p className="text-[11px] font-medium text-neutral-500">
                      {t("detail.notes")}
                    </p>
                    <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-neutral-700">
                      {opp.notes}
                    </p>
                  </div>
                )}
              </div>
            )}

            {tab === "history" && <HistoryTab opportunityId={opp.id} />}
            {tab === "contacts" && <ContactsTab opportunityId={opp.id} />}
            {tab === "attachments" && <AttachmentsTab opportunityId={opp.id} />}
            {tab === "events" && (
              <EventsTab opportunityId={opp.id} companyName={opp.company_name} />
            )}
          </div>

          {tab === "summary" && (
            <div className="shrink-0 px-4 pb-3">
              <div className="rounded-[13px] border border-line bg-white shadow-soft transition-colors focus-within:border-neutral-300">
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void addNote();
                    }
                  }}
                  placeholder={t("detail.quickNote")}
                  className="h-10 w-full rounded-t-[13px] bg-transparent px-3.5 text-[12.5px] text-neutral-900 outline-none placeholder:text-neutral-400"
                />
                <div className="flex items-center px-2 pb-2">
                  <span className="flex items-center gap-1.5 rounded-md bg-neutral-100 px-2 py-1 text-[10.5px] font-medium text-neutral-500">
                    <Sparkles size={11} strokeWidth={2} />
                    woop
                  </span>
                  <button
                    onClick={() => void addNote()}
                    disabled={!note.trim() || savingNote}
                    className="ml-auto cursor-pointer rounded-md border border-line bg-white px-2 py-1 text-[10.5px] text-neutral-600 transition-colors hover:bg-neutral-50 disabled:opacity-40"
                  >
                    {t("detail.quickNoteAdd")}
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="flex shrink-0 items-center gap-2 border-t border-line bg-surface px-4 py-2">
            <div>
              <DropdownSelect
                value={opp.status}
                onChange={(v) => changeStatus(v as OpportunityStatus)}
                ariaLabel={t("detail.statusAria")}
                className="w-36"
                options={OPPORTUNITY_STATUSES.map((s) => ({
                  value: s.id,
                  label: t(`status.${s.id}`),
                  className: statusMeta(s.id).textClass,
                  dotClassName: statusMeta(s.id).dotClass,
                }))}
              />
            </div>
            <button
              onClick={() => openCreate(opp.id)}
              className="cursor-pointer rounded-md px-2 py-1 text-[11.5px] text-neutral-600 transition-colors hover:bg-neutral-100"
            >
              {t("detail.edit")}
            </button>
            <button
              onClick={() => void handleDuplicate()}
              className="cursor-pointer rounded-md px-2 py-1 text-[11.5px] text-neutral-600 transition-colors hover:bg-neutral-100"
            >
              {t("detail.duplicate")}
            </button>
            <button
              onClick={handleDelete}
              className={`ml-auto cursor-pointer rounded-md px-2 py-1 text-[11.5px] transition-colors ${
                confirming
                  ? "bg-red-50 font-medium text-red-500"
                  : "text-neutral-500 hover:bg-neutral-100 hover:text-red-500"
              }`}
            >
              {confirming ? t("detail.confirmDelete") : t("detail.delete")}
            </button>
          </div>
        </div>
      )}
    </View>
  );
}
