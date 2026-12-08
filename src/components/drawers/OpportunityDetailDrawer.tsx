import { useCallback, useEffect, useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import Drawer from "../drawer/Drawer";
import DropdownSelect from "../fields/DropdownSelect";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import { useToastStore } from "../../store/useToastStore";
import { useT } from "../../i18n/useT";
import {
  getOpportunityById,
  type OpportunityFull,
  type OpportunityStatus,
  type SalaryPeriod,
} from "../../db";
import { OPPORTUNITY_STATUSES, statusMeta } from "../../domain/status";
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
  const { view, selectedOpportunityId, openCreate, openDetail, close } = useDrawerStore();
  const open = view === "detail";
  const { update, remove, restore, refresh, duplicate } = useOpportunitiesStore();
  const pushToast = useToastStore((s) => s.push);
  // is_favorite puede cambiar desde fuera (Ctrl+D, lista, kanban): leerlo del store.
  const storeFavorite = useOpportunitiesStore((s) =>
    s.opportunities.find((o) => o.id === selectedOpportunityId)?.is_favorite,
  );

  const [opp, setOpp] = useState<OpportunityFull | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [tab, setTab] = useState<Tab>("summary");

  const reload = useCallback(async () => {
    if (selectedOpportunityId) {
      setOpp(await getOpportunityById(selectedOpportunityId));
    }
  }, [selectedOpportunityId]);

  useEffect(() => {
    if (!open || !selectedOpportunityId) {
      setOpp(null);
      setConfirming(false);
      setTab("summary");
      return;
    }
    void reload();
  }, [open, selectedOpportunityId, reload]);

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

  return (
    <Drawer
      open={open}
      onClose={close}
      variant="center"
      width={860}
      className="h-[75vh]"
      title={
        opp ? t("detail.title", { type: t(`type.${opp.type === "job" ? "jobOffer" : "freelance"}`) }) : ""
      }
    >
      {opp && (
        <div className="flex h-full min-h-0 flex-col">
          <div className="flex shrink-0 items-center gap-1 border-b border-neutral-100 px-4 pt-1">
            {TABS.map((key) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`cursor-pointer border-b-2 px-3 py-2 text-[13px] transition-colors ${
                  tab === key
                    ? "border-neutral-900 font-medium text-neutral-900"
                    : "border-transparent text-neutral-500 hover:text-neutral-800"
                }`}
              >
                {t(`detail.tab.${key}`)}
              </button>
            ))}
            <span className="ml-auto pb-1">
              <FavoriteStar
                filled={!!(storeFavorite ?? opp.is_favorite)}
                onToggle={() => void toggleFavorite()}
                className="text-[16px]"
              />
            </span>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-6">
            {tab === "summary" && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2 pl-6 lg:pl-24">
                  <div className="flex items-center gap-2">
                    <h2 className="text-[17px] font-semibold text-neutral-900">
                      {opp.company_name}
                    </h2>
                  </div>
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
                      {t(`periodDetail.${opp.salary_period}` as `periodDetail.${SalaryPeriod}`)}
                    </p>
                  )}
                </div>

                <div className="pl-6 lg:pl-24">
                  <TagsEditor
                    opportunityId={opp.id}
                    onChanged={() => void onTagsChanged()}
                  />
                </div>

                {opp.type === "freelance" ? (
                  <FreelancePanel opportunityId={opp.id} />
                ) : (
                  opp.benefits.length > 0 && (
                    <div className="flex flex-wrap gap-x-6 gap-y-1.5 pl-6 lg:pl-24">
                      {opp.benefits.map((b) => (
                        <span key={b.id} className="text-[13px] text-blue-600">
                          {b.name}
                        </span>
                      ))}
                    </div>
                  )
                )}

                {opp.requirements.length > 0 && (
                  <div className="pl-6 lg:pl-24">
                    <p className="mb-2 text-[12px] font-medium text-neutral-500">
                      {t("detail.requirements")}
                    </p>
                    <ol className="list-decimal space-y-1 pl-4 text-[13px] leading-relaxed text-neutral-900 marker:text-neutral-400">
                      {opp.requirements.map((r) => (
                        <li key={r.id}>{r.text}</li>
                      ))}
                    </ol>
                  </div>
                )}

                {opp.notes && (
                  <div className="pl-6 lg:pl-24">
                    <p className="mb-1 text-[12px] font-medium text-neutral-500">
                      {t("detail.notes")}
                    </p>
                    <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-neutral-800">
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

          <div className="flex shrink-0 items-center gap-3 border-t border-neutral-100 px-6 py-3">
            <div>
              <DropdownSelect
                value={opp.status}
                onChange={(v) => changeStatus(v as OpportunityStatus)}
                ariaLabel={t("detail.statusAria")}
                className="w-40"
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
              className="cursor-pointer rounded-lg px-3 py-1.5 text-[13px] text-neutral-600 transition-colors hover:bg-neutral-100"
            >
              {t("detail.edit")}
            </button>
            <button
              onClick={() => void handleDuplicate()}
              className="cursor-pointer rounded-lg px-3 py-1.5 text-[13px] text-neutral-600 transition-colors hover:bg-neutral-100"
            >
              {t("detail.duplicate")}
            </button>
            <button
              onClick={handleDelete}
              className={`ml-auto cursor-pointer rounded-lg px-3 py-1.5 text-[13px] transition-colors ${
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
    </Drawer>
  );
}
