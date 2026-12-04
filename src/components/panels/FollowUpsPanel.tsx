import { useState } from "react";
import { BellRing, Check, Copy, Undo2 } from "lucide-react";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import { useSettingsStore } from "../../store/useSettings";
import { useT, useLocale } from "../../i18n/useT";
import { useDrawerStore } from "../../store/useDrawerStore";
import {
  addActivity,
  renderFollowUpTemplate,
  snoozeFollowUp,
  type FollowUpCandidate,
} from "../../db";
import { statusMeta } from "../../domain/status";

function templatesFrom(settings: string | undefined): string[] {
  try {
    const arr = JSON.parse(settings ?? "[]");
    return Array.isArray(arr) ? arr.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function Item({ candidate }: { candidate: FollowUpCandidate }) {
  const t = useT();
  const locale = useLocale();
  const { refresh, refreshFollowUps, setStatus } = useOpportunitiesStore();
  const settings = useSettingsStore((s) => s.settings);
  const openDetail = useDrawerStore((s) => s.openDetail);
  const [showTemplates, setShowTemplates] = useState(false);
  const [copied, setCopied] = useState(false);

  const opp = candidate.opportunity;
  const templates = templatesFrom(settings?.followUpTemplates);
  const contactName = null; // se resuelve al copiar si hay contactos

  const render = (tpl: string) =>
    renderFollowUpTemplate(
      tpl,
      opp,
      contactName,
      candidate.daysSilent,
      settings?.userName ?? "",
    );

  const copyTemplate = async (tpl: string) => {
    try {
      await navigator.clipboard.writeText(render(tpl));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* portapapeles no disponible */ }
    setShowTemplates(false);
  };

  const markContacted = async () => {
    await addActivity({
      opportunity_id: opp.id,
      kind: "note",
      body: t("followUp.loggedNote", { days: candidate.daysSilent }),
    });
    await refreshFollowUps();
    await refresh();
  };

  const snooze = async () => {
    await snoozeFollowUp(opp.id, 3);
    await refreshFollowUps();
  };

  const archive = async () => {
    await setStatus(opp.id, "withdrawn");
    await refreshFollowUps();
  };

  const btn =
    "flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] text-neutral-500 transition-colors hover:bg-neutral-100";

  return (
    <li className="flex flex-col gap-1.5 py-2">
      <div className="flex items-center gap-2">
        <button
          onClick={() => openDetail(opp.id)}
          className="min-w-0 flex-1 cursor-pointer text-left"
        >
          <p className="truncate text-[13px] font-medium text-neutral-900">
            {opp.company_name}
          </p>
          <p className="text-[11px] text-neutral-500">
            {t("followUp.silentDays", { days: candidate.daysSilent })} ·{" "}
            {new Date(candidate.lastTouch).toLocaleDateString(locale)}
          </p>
        </button>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${statusMeta(opp.status).dotClass} ${statusMeta(opp.status).textClass}`}
        >
          {t(`status.${opp.status}`)}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <button onClick={markContacted} className={`${btn} text-emerald-600 hover:bg-emerald-50`}>
          <Check size={12} /> {t("followUp.contacted")}
        </button>
        <button onClick={snooze} className={btn} title={t("followUp.snoozeTip")}>
          <Undo2 size={12} /> {t("followUp.snooze")}
        </button>
        <button onClick={archive} className={`${btn} hover:text-red-500`}>
          {t("followUp.archive")}
        </button>
        {templates.length > 0 && (
          <div className="relative">
            <button onClick={() => setShowTemplates(!showTemplates)} className={btn}>
              <Copy size={12} /> {copied ? t("followUp.copied") : t("followUp.copyTemplate")}
            </button>
            {showTemplates && (
              <div className="absolute bottom-full left-0 z-20 mb-1 w-72 rounded-lg border border-neutral-200 bg-white p-1 shadow-lg">
                {templates.map((tpl, i) => (
                  <button
                    key={i}
                    onClick={() => void copyTemplate(tpl)}
                    className="block w-full cursor-pointer rounded-md px-2 py-1.5 text-left text-[11px] text-neutral-600 hover:bg-neutral-100"
                  >
                    <span className="mb-0.5 block font-medium text-neutral-400">
                      {t("followUp.templateN", { n: i + 1 })}
                    </span>
                    <span className="line-clamp-2">{render(tpl)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

export default function FollowUpsPanel() {
  const t = useT();
  const followUps = useOpportunitiesStore((s) => s.followUps);
  const enabled = useSettingsStore((s) => s.settings?.followUpEnabled !== false);

  if (!enabled || followUps.length === 0) return null;

  return (
    <section className="w-full shrink-0 rounded-xl border border-amber-200 bg-amber-50/60 p-2">
      <header className="flex items-center gap-1.5 px-1 pb-1">
        <BellRing size={13} className="text-amber-600" />
        <h3 className="text-[12px] font-semibold text-amber-800">
          {t("followUp.title")}
        </h3>
        <span className="rounded-full bg-amber-200 px-1.5 text-[10px] font-medium text-amber-900">
          {followUps.length}
        </span>
      </header>
      <ul className="max-h-40 divide-y divide-amber-100 overflow-y-auto">
        {followUps.slice(0, 8).map((c) => (
          <Item key={c.opportunity.id} candidate={c} />
        ))}
      </ul>
    </section>
  );
}
