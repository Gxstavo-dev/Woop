import { useCallback, useEffect, useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import {
  Activity,
  Banknote,
  Briefcase,
  CalendarDays,
  Check,
  FileText,
  Gift,
  Link2,
  MapPin,
} from "lucide-react";
import View from "../../ui/View";
import DropdownSelect from "../fields/DropdownSelect";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import { useToastStore } from "../../store/useToastStore";
import { useLocale, useT } from "../../i18n/useT";
import {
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
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
                  <div className="flex min-w-0 flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-neutral-50 px-2.5 py-1 text-[10.5px] font-medium ${statusMeta(opp.status).textClass}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${statusMeta(opp.status).dotClass}`}
                        />
                        {t(`status.${opp.status}`)}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[11.5px] text-neutral-500">
                        <Briefcase
                          size={12}
                          strokeWidth={1.9}
                          className="text-neutral-400"
                        />
                        {t(`type.${opp.type}`)}
                      </span>
                      {opp.location && (
                        <span className="inline-flex items-center gap-1.5 text-[11.5px] text-neutral-500">
                          <MapPin
                            size={12}
                            strokeWidth={1.9}
                            className="text-neutral-400"
                          />
                          {opp.location}
                        </span>
                      )}
                    </div>
                    {salaryText && (
                      <p className="inline-flex items-center gap-1.5 text-[11px] text-neutral-400">
                        <Banknote size={12} strokeWidth={1.9} />
                        {salaryText}
                      </p>
                    )}
                  </div>
                  {opp.source_url && (
                    <button
                      onClick={() => openUrl(opp.source_url!)}
                      className="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] text-neutral-500 transition-colors hover:border-neutral-300 hover:text-neutral-800"
                    >
                      <Link2 size={12} strokeWidth={1.9} />
                      <span className="max-w-[220px] truncate">
                        {opp.source_url}
                      </span>
                    </button>
                  )}
                </div>

                <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_248px] md:gap-8">
                  <div className="flex min-w-0 flex-col divide-y divide-line">

                    <section className="flex flex-col gap-3 pb-6">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-[9.5px] font-medium uppercase tracking-[0.16em] text-neutral-400">
                          {t("detail.recentActivity")}
                        </p>
                        <button
                          onClick={() => setTab("history")}
                          className="cursor-pointer text-[10.5px] text-neutral-400 transition-colors hover:text-neutral-700"
                        >
                          {t("detail.viewHistory")} →
                        </button>
                      </div>
                      {activity.length === 0 ? (
                        <p className="rounded-lg border border-dashed border-line px-3 py-4 text-[12px] text-neutral-400">
                          {t("detail.noActivity")}
                        </p>
                      ) : (
                        <div className="relative">
                          <span
                            aria-hidden="true"
                            className="absolute bottom-1.5 left-[3px] top-1.5 w-px bg-line"
                          />
                          <ol className="flex flex-col gap-0.5">
                            {activity.slice(0, 4).map((a) => (
                              <li
                                key={a.id}
                                className="relative flex items-baseline gap-3 py-1 pl-5"
                              >
                                <span
                                  aria-hidden="true"
                                  className="absolute left-0 top-[8px] h-[7px] w-[7px] rounded-full border border-line bg-neutral-300"
                                />
                                <span className="min-w-0 flex-1 line-clamp-2 text-[12.5px] leading-snug text-neutral-700">
                                  {a.kind === "status_change"
                                    ? t("history.statusChange")
                                    : a.body ||
                                      t(
                                        `history.kind.${a.kind}` as TranslationKey,
                                      )}
                                </span>
                                <span className="shrink-0 text-[10px] tabular-nums text-neutral-400">
                                  {relativeTime(a.occurred_at, locale)}
                                </span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}
                    </section>

                    {opp.type === "freelance" ? (
                      <section className="py-6">
                        <FreelancePanel opportunityId={opp.id} />
                      </section>
                    ) : (
                      opp.benefits.length > 0 && (
                        <section className="flex flex-wrap items-center gap-1.5 py-6">
                          <Gift
                            size={12}
                            strokeWidth={1.9}
                            className="mr-1 text-neutral-400"
                          />
                          {opp.benefits.map((b) => (
                            <span
                              key={b.id}
                              className="rounded-full border border-line bg-neutral-50 px-2.5 py-1 text-[11px] text-neutral-600"
                            >
                              {b.name}
                            </span>
                          ))}
                        </section>
                      )
                    )}

                    {opp.requirements.length > 0 && (
                      <section className="flex flex-col gap-3 py-6">
                        <p className="text-[9.5px] font-medium uppercase tracking-[0.16em] text-neutral-400">
                          {t("detail.requirements")}
                        </p>
                        <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
                          {opp.requirements.map((r) => (
                            <li key={r.id} className="flex items-start gap-2">
                              <Check
                                size={12}
                                strokeWidth={2}
                                className="mt-[3px] shrink-0 text-neutral-300"
                              />
                              <span className="text-[12.5px] leading-relaxed text-neutral-700">
                                {r.text}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}

                    {opp.notes && (
                      <section className="flex flex-col gap-2.5 py-6">
                        <p className="inline-flex items-center gap-1.5 text-[9.5px] font-medium uppercase tracking-[0.16em] text-neutral-400">
                          <FileText size={11} strokeWidth={1.9} />
                          {t("detail.notes")}
                        </p>
                        <p className="max-w-[68ch] whitespace-pre-wrap border-l-2 border-line pl-3 text-[12.5px] leading-relaxed text-neutral-700">
                          {opp.notes}
                        </p>
                      </section>
                    )}
                  </div>

                  <aside className="flex min-w-0 flex-col gap-4 border-t border-line pt-5 md:border-l md:border-t-0 md:pl-6 md:pt-0">
                    <TagsEditor
                      opportunityId={opp.id}
                      onChanged={() => void onTagsChanged()}
                    />
                    <div className="flex flex-col gap-2.5 border-t border-line pt-4 text-[11px] text-neutral-500">
                      <span className="inline-flex items-center gap-2">
                        <CalendarDays
                          size={12}
                          strokeWidth={1.9}
                          className="text-neutral-400"
                        />
                        {t("detail.appliedAgo", {
                          time: relativeTime(opp.applied_at, locale),
                        })}
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <Activity
                          size={12}
                          strokeWidth={1.9}
                          className="text-neutral-400"
                        />
                        {t("detail.activityCount", { count: activity.length })}
                      </span>
                    </div>
                  </aside>
                </div>
              </div>
            )}

            {tab === "history" && <HistoryTab opportunityId={opp.id} />}
            {tab === "contacts" && <ContactsTab opportunityId={opp.id} />}
            {tab === "attachments" && <AttachmentsTab opportunityId={opp.id} />}
            {tab === "events" && (
              <EventsTab opportunityId={opp.id} companyName={opp.company_name} />
            )}
          </div>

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
