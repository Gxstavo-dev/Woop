import { useEffect, useMemo, useState, type ReactNode } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { MapPin, Star, X } from "lucide-react";
import Drawer from "../drawer/Drawer";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useCompareStore } from "../../store/useCompareStore";
import { useT } from "../../i18n/useT";
import {
  getOpportunityById,
  listBenefitValues,
  toMonthly,
  upsertBenefitValue,
  type BenefitValue,
  type OpportunityFull,
} from "../../db";
import { statusMeta } from "../../domain/status";

/** Comparador de ofertas: tabla lado a lado para 2–4 seleccionadas. */
export default function CompareDrawer() {
  const t = useT();
  const { view, close } = useDrawerStore();
  const open = view === "compare";
  const selectedIds = useCompareStore((s) => s.selectedIds);
  const clearSelection = useCompareStore((s) => s.clear);

  const [opps, setOpps] = useState<OpportunityFull[]>([]);
  const [values, setValues] = useState<Map<string, BenefitValue>>(new Map());
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    void (async () => {
      const full = await Promise.all(selectedIds.map((id) => getOpportunityById(id)));
      setOpps(full.filter((o): o is OpportunityFull => !!o));
      const bvs = await listBenefitValues();
      setValues(new Map(bvs.map((v) => [v.benefit_id, v])));
      setDrafts(
        Object.fromEntries(
          bvs.map((v) => [v.benefit_id, String(v.monthly_value)]),
        ),
      );
    })();
  }, [open, selectedIds]);

  // Unión de beneficios de todas las ofertas comparadas.
  const allBenefits = useMemo(() => {
    const map = new Map<string, string>();
    for (const o of opps) {
      for (const b of o.benefits) map.set(b.id, b.name);
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [opps]);

  const saveValue = async (benefitId: string) => {
    const raw = drafts[benefitId];
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0) return;
    const currency = opps[0]?.salary_currency || "USD";
    await upsertBenefitValue(benefitId, n, currency);
    setValues((prev) => {
      const next = new Map(prev);
      next.set(benefitId, { benefit_id: benefitId, monthly_value: n, currency });
      return next;
    });
  };

  /** Salario mensual normalizado (null si no hay o es "project"). */
  const monthlyOf = (o: OpportunityFull) =>
    o.salary_amount == null ? null : toMonthly(o.salary_amount, o.salary_period);

  /** Total estimado: sueldo mensual + valores de beneficios (misma moneda). */
  const totalOf = (o: OpportunityFull) => {
    const base = monthlyOf(o);
    if (base == null) return null;
    const cur = o.salary_currency || "USD";
    let extra = 0;
    for (const b of o.benefits) {
      const v = values.get(b.id);
      if (v && (v.currency === cur || !v.currency)) extra += v.monthly_value;
    }
    return base + extra;
  };

  const hasBenefit = (o: OpportunityFull, benefitId: string) =>
    o.benefits.some((b) => b.id === benefitId);

  const openMap = (location: string | null) => {
    if (!location) return;
    void openUrl(
      `https://www.openstreetmap.org/search?query=${encodeURIComponent(location)}`,
    );
  };

  const fmtMoney = (n: number | null, currency: string) =>
    n == null ? "—" : `${n.toLocaleString()} ${currency}`;

  return (
    <Drawer
      open={open}
      onClose={() => {
        clearSelection();
        close();
      }}
      variant="center"
      width={Math.min(1100, 240 + opps.length * 220)}
      title={t("compare.title")}
      className="h-[85vh]"
    >
      <div className="flex h-full min-h-0 flex-col overflow-auto p-5">
        {opps.length < 2 ? (
          <p className="text-[13px] text-neutral-500">{t("compare.needTwo")}</p>
        ) : (
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr>
                <th className="w-40 p-2 text-left text-[12px] font-normal text-neutral-400" />
                {opps.map((o) => (
                  <th key={o.id} className="min-w-44 p-2 text-left align-top">
                    <div className="flex items-start justify-between gap-1">
                      <div>
                        <p className="font-medium">{o.company_name}</p>
                        <p className="text-[11px] font-normal" style={{ color: statusMeta(o.status).colorVar }}>
                          {t(`status.${o.status}`)}
                        </p>
                      </div>
                      {!!o.is_favorite && <Star size={12} className="fill-amber-400 text-amber-400" />}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <Row label={t("compare.type")}>
                {opps.map((o) => (
                  <td key={o.id} className="p-2">
                    {t(o.type === "job" ? "type.job" : "type.freelance")}
                  </td>
                ))}
              </Row>
              <Row label={t("compare.location")}>
                {opps.map((o) => (
                  <td key={o.id} className="p-2">
                    {o.location ? (
                      <button
                        onClick={() => openMap(o.location)}
                        className="flex cursor-pointer items-center gap-1 text-blue-600 hover:underline"
                        title={t("compare.viewMap")}
                      >
                        <MapPin size={11} /> {o.location}
                      </button>
                    ) : (
                      "—"
                    )}
                  </td>
                ))}
              </Row>
              <Row label={t("compare.salary")}>
                {opps.map((o) => (
                  <td key={o.id} className="p-2">
                    {o.salary_amount != null ? (
                      <>
                        {o.salary_amount.toLocaleString()} {o.salary_currency}{" "}
                        <span className="text-neutral-400">/ {t(`period.${o.salary_period}`)}</span>
                        {monthlyOf(o) != null && (
                          <p className="text-[11px] text-neutral-500">
                            {t("compare.perMonth")}: {monthlyOf(o)!.toLocaleString()} {o.salary_currency}
                          </p>
                        )}
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                ))}
              </Row>
              <Row label={t("compare.tags")}>
                {opps.map((o) => (
                  <td key={o.id} className="p-2">
                    {o.tags.length
                      ? o.tags.map((tg) => tg.name).join(", ")
                      : "—"}
                  </td>
                ))}
              </Row>
              <Row label={t("compare.benefits")} header>
                {opps.map((o) => <td key={o.id} className="p-2" colSpan={1} />)}
              </Row>
              {allBenefits.map((b) => (
                <tr key={b.id} className="border-t border-neutral-50">
                  <td className="p-2 text-neutral-600">{b.name}</td>
                  {opps.map((o) => (
                    <td key={o.id} className="p-2">
                      {hasBenefit(o, b.id) ? (
                        <span className="text-green-600">✓</span>
                      ) : (
                        <span className="text-neutral-300">·</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
              {allBenefits.length > 0 && (
                <>
                  <Row label={t("compare.benefitValue")} header>
                    {opps.map((o) => <td key={o.id} className="p-2" />)}
                  </Row>
                  {allBenefits.map((b) => (
                    <tr key={`v-${b.id}`} className="border-t border-neutral-50">
                      <td className="p-2 pl-6 text-[12px] text-neutral-500">{b.name}</td>
                      <td colSpan={opps.length} className="p-2">
                        <input
                          value={drafts[b.id] ?? ""}
                          onChange={(e) =>
                            setDrafts((d) => ({ ...d, [b.id]: e.target.value }))
                          }
                          onBlur={() => void saveValue(b.id)}
                          onKeyDown={(e) => e.key === "Enter" && void saveValue(b.id)}
                          placeholder="0"
                          className="h-6 w-24 rounded border border-neutral-200 px-1.5 text-[12px] outline-none focus:border-neutral-400"
                        />
                        <span className="ml-1 text-[11px] text-neutral-400">
                          {opps[0]?.salary_currency || "USD"}/mes
                        </span>
                      </td>
                    </tr>
                  ))}
                </>
              )}
              <Row label={t("compare.total")}>
                {opps.map((o) => (
                  <td key={o.id} className="p-2 font-medium">
                    {fmtMoney(totalOf(o), o.salary_currency || "USD")}
                  </td>
                ))}
              </Row>
            </tbody>
          </table>
        )}
        <div className="mt-auto flex items-center justify-between pt-3">
          <p className="text-[12px] text-neutral-400">{t("compare.hint")}</p>
          <button
            onClick={clearSelection}
            className="flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[12px] text-neutral-500 hover:bg-neutral-100"
          >
            <X size={12} /> {t("compare.clear")}
          </button>
        </div>
      </div>
    </Drawer>
  );
}

function Row({
  label,
  children,
  header,
}: {
  label: string;
  children: ReactNode;
  header?: boolean;
}) {
  return (
    <tr className={header ? "" : "border-t border-neutral-100"}>
      <td
        className={`p-2 text-neutral-500 ${header ? "text-[11px] uppercase tracking-wide text-neutral-400" : ""}`}
      >
        {label}
      </td>
      {children}
    </tr>
  );
}
