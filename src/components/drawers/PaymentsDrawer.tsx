import { useCallback, useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Drawer from "../drawer/Drawer";
import StyledSelect from "../fields/StyledSelect";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useT, useLocale, useCssVar } from "../../i18n/useT";
import {
  freelanceOutstanding,
  freelanceTotal,
  listFreelanceClients,
  listFreelanceCurrencies,
  listFreelanceJobs,
  paidByMonth,
  type FreelanceJob,
} from "../../db";

/** Vista Cobros: pendientes por cobrar + total cobrado por mes. */
export default function PaymentsDrawer() {
  const t = useT();
  const locale = useLocale();
  const cv = useCssVar();
  const { view, close, openDetail } = useDrawerStore();
  const open = view === "payments";

  const [jobs, setJobs] = useState<FreelanceJob[]>([]);
  const [monthly, setMonthly] = useState<
    { month: string; currency: string; total: number }[]
  >([]);
  const [clients, setClients] = useState<string[]>([]);
  const [currencies, setCurrencies] = useState<string[]>([]);
  const [client, setClient] = useState("");
  const [currency, setCurrency] = useState("");
  const [pendingOnly, setPendingOnly] = useState(true);

  const reload = useCallback(async () => {
    const [j, m, c, cur] = await Promise.all([
      listFreelanceJobs({ pendingOnly, client: client || undefined, currency: currency || undefined }),
      paidByMonth(),
      listFreelanceClients(),
      listFreelanceCurrencies(),
    ]);
    setJobs(j);
    setMonthly(m);
    setClients(c);
    setCurrencies(cur);
  }, [pendingOnly, client, currency]);

  useEffect(() => {
    if (open) void reload();
  }, [open, reload]);

  // Totales pendientes agrupados por moneda (sin mezclar).
  const pendingByCurrency = useMemo(() => {
    const map = new Map<string, number>();
    for (const j of jobs) {
      if (j.payment_status === "paid") continue;
      const out = freelanceOutstanding(j);
      if (out == null) continue;
      map.set(j.currency, (map.get(j.currency) ?? 0) + out);
    }
    return [...map.entries()].sort();
  }, [jobs]);

  // Serie mensual filtrada por moneda seleccionada (o la primera disponible).
  const { chartData, chartCur } = useMemo(() => {
    const byCur = new Map<string, Map<string, number>>();
    for (const r of monthly) {
      if (!byCur.has(r.currency)) byCur.set(r.currency, new Map());
      byCur.get(r.currency)!.set(r.month, (byCur.get(r.currency)!.get(r.month) ?? 0) + r.total);
    }
    const cur = currency || [...byCur.keys()][0] || "";
    const series = byCur.get(cur);
    const data = series
      ? [...series.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .slice(-12)
          .map(([month, total]) => ({ month, total }))
      : [];
    return { chartData: data, chartCur: cur };
  }, [monthly, currency]);

  const money = (n: number, cur: string) =>
    `${n.toLocaleString(locale)} ${cur}`;

  const tooltipStyle = {
    background: cv("--c-white"),
    border: `1px solid ${cv("--c-neutral-200")}`,
    borderRadius: 8,
    fontSize: 12,
    color: cv("--c-neutral-900"),
  } as const;

  return (
    <Drawer
      open={open}
      onClose={close}
      variant="center"
      width={760}
      className="h-[80vh]"
      title={t("payments.title")}
    >
      <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto p-5">
        {/* Filtros */}
        <div className="flex flex-wrap items-center gap-2">
          <StyledSelect
            value={client}
            onChange={setClient}
            options={[
              { value: "", label: t("payments.allClients") },
              ...clients.map((c) => ({ value: c, label: c })),
            ]}
            className="w-44"
          />
          <StyledSelect
            value={currency}
            onChange={setCurrency}
            options={[
              { value: "", label: t("payments.allCurrencies") },
              ...currencies.map((c) => ({ value: c, label: c })),
            ]}
            className="w-28"
          />
          <button
            onClick={() => setPendingOnly((v) => !v)}
            className={`cursor-pointer rounded-full px-3 py-1 text-[12px] transition-colors ${
              pendingOnly
                ? "bg-neutral-900 text-white"
                : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
            }`}
          >
            {t("payments.pendingOnly")}
          </button>
        </div>

        {/* Pendientes por cobrar */}
        <section>
          <h3 className="mb-2 text-[13px] font-semibold text-neutral-800">
            {t("payments.pending")}
          </h3>
          {pendingByCurrency.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-3">
              {pendingByCurrency.map(([cur, total]) => (
                <span key={cur} className="rounded-lg bg-amber-50 px-3 py-1 text-[13px] text-amber-800">
                  {t("payments.outstanding")}: <strong>{money(total, cur)}</strong>
                </span>
              ))}
            </div>
          )}
          {jobs.length === 0 ? (
            <p className="text-[13px] text-neutral-400">{t("payments.empty")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-neutral-100 rounded-xl border border-neutral-200">
              {jobs.map((j) => {
                const total = freelanceTotal(j);
                const out = freelanceOutstanding(j);
                const clientName = j.client_name || j.company_name;
                const overdue =
                  j.due_date &&
                  j.payment_status !== "paid" &&
                  new Date(j.due_date).getTime() < Date.now();
                return (
                  <li key={j.opportunity_id}>
                    <button
                      onClick={() => openDetail(j.opportunity_id)}
                      className="flex w-full cursor-pointer items-center gap-3 px-3 py-2.5 text-left hover:bg-neutral-50"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-medium text-neutral-900">
                          {clientName}
                        </p>
                        <p className="truncate text-[12px] text-neutral-500">
                          {j.company_name}
                          {j.due_date &&
                            ` · ${t("freelance.dueDate")}: ${new Date(j.due_date).toLocaleDateString(locale)}`}
                        </p>
                      </div>
                      <span className="text-[12px] text-neutral-500">
                        {total != null ? money(total, j.currency) : "—"}
                      </span>
                      <span className="w-24 text-right text-[12px] font-medium text-neutral-700">
                        {out != null ? money(out, j.currency) : "—"}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] ${
                          overdue
                            ? "bg-red-50 text-red-600"
                            : "bg-neutral-100 text-neutral-500"
                        }`}
                      >
                        {t(`payStatus.${j.payment_status}`)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Total cobrado por mes */}
        <section className="min-h-48 flex-1">
          <h3 className="mb-2 text-[13px] font-semibold text-neutral-800">
            {t("payments.monthly")}
            {chartCur ? ` · ${chartCur}` : ""}
          </h3>
          {chartData.length === 0 ? (
            <p className="text-[13px] text-neutral-400">{t("payments.noPayments")}</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={cv("--c-neutral-200")} vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: cv("--c-neutral-500") }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: cv("--c-neutral-500") }}
                  tickLine={false}
                  axisLine={false}
                  width={60}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v) => money(Number(v), chartCur)}
                />
                <Bar dataKey="total" fill={cv("--c-green-600")} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </section>
      </div>
    </Drawer>
  );
}
