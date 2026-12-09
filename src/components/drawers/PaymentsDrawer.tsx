import { useCallback, useEffect, useMemo, useState } from "react";
import View from "../../ui/View";
import StyledSelect from "../fields/StyledSelect";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useT, useLocale } from "../../i18n/useT";
import {
  freelanceOutstanding,
  freelanceTotal,
  listFreelanceClients,
  listFreelanceCurrencies,
  listFreelanceJobs,
  paidByDay,
  type FreelanceJob,
} from "../../db";

interface HeatCell {
  key: string;
  date: Date;
  total: number;
  col: number;
  row: number;
}

const DAY_MS = 86_400_000;
const HEAT_CELL = 9;
const HEAT_STEP = 11;
const HEAT_LEFT = 24;
const HEAT_TOP = 15;
const HEAT_LEVEL_OPACITY = [0, 0.2, 0.4, 0.6, 0.9];
const HEAT_LEVEL_CLASS = ["", "opacity-20", "opacity-40", "opacity-60", "opacity-90"];

const atMidnight = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;
const parseDayKey = (key: string) => {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
};
const monthShort = (locale: string, d: Date) =>
  d.toLocaleDateString(locale, { month: "short" }).replace(".", "");
const monthShortYear = (locale: string, d: Date) =>
  d
    .toLocaleDateString(locale, { month: "short", year: "2-digit" })
    .replace(".", "");
const weekdayShort = (locale: string, dow: number) =>
  new Date(2024, 0, 7 + dow)
    .toLocaleDateString(locale, { weekday: "short" })
    .replace(".", "");
const fullDate = (locale: string, d: Date) =>
  d.toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

function heatLevel(total: number, max: number): number {
  if (total <= 0 || max <= 0) return 0;
  const ratio = total / max;
  if (ratio >= 0.75) return 4;
  if (ratio >= 0.5) return 3;
  if (ratio >= 0.25) return 2;
  return 1;
}

/** Heatmap tipo GitHub: un cuadro por día, intensidad según lo cobrado. */
function PaymentsHeatmap({
  cells,
  months,
  weeks,
  currency,
  locale,
  label,
}: {
  cells: HeatCell[];
  months: { col: number; label: string }[];
  weeks: number;
  currency: string;
  locale: string;
  label: string;
}) {
  const max = Math.max(...cells.map((c) => c.total), 0);
  const width = HEAT_LEFT + weeks * HEAT_STEP;
  const height = HEAT_TOP + 7 * HEAT_STEP;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="mx-auto block w-full max-w-[860px]"
      role="img"
      aria-label={label}
    >
      {months.map((m) => (
        <text
          key={`${m.col}-${m.label}`}
          x={HEAT_LEFT + m.col * HEAT_STEP}
          y={9}
          fontSize={9.5}
          fill="var(--c-neutral-400)"
        >
          {m.label}
        </text>
      ))}
      {[1, 3, 5].map((row) => (
        <text
          key={row}
          x={0}
          y={HEAT_TOP + row * HEAT_STEP + HEAT_CELL / 2}
          dominantBaseline="middle"
          fontSize={9}
          fill="var(--c-neutral-400)"
        >
          {weekdayShort(locale, row)}
        </text>
      ))}
      {cells.map((c) => {
        const level = heatLevel(c.total, max);
        return (
          <g key={c.key} className="transition-opacity hover:opacity-70">
            <title>
              {`${fullDate(locale, c.date)}: ${c.total.toLocaleString(locale)} ${currency}`}
            </title>
            <rect
              x={HEAT_LEFT + c.col * HEAT_STEP}
              y={HEAT_TOP + c.row * HEAT_STEP}
              width={HEAT_CELL}
              height={HEAT_CELL}
              rx={2}
              fill={
                c.total > 0 ? "var(--c-green-600)" : "var(--c-neutral-100)"
              }
              fillOpacity={c.total > 0 ? HEAT_LEVEL_OPACITY[level] : 1}
            />
          </g>
        );
      })}
    </svg>
  );
}

/** Vista Cobros: pendientes por cobrar + total cobrado por mes. */
export default function PaymentsDrawer() {
  const t = useT();
  const locale = useLocale();
  const { close, openDetail } = useDrawerStore();

  const [jobs, setJobs] = useState<FreelanceJob[]>([]);
  const [daily, setDaily] = useState<
    { day: string; currency: string; total: number }[]
  >([]);
  const [clients, setClients] = useState<string[]>([]);
  const [currencies, setCurrencies] = useState<string[]>([]);
  const [client, setClient] = useState("");
  const [currency, setCurrency] = useState("");
  const [pendingOnly, setPendingOnly] = useState(true);

  const reload = useCallback(async () => {
    const [j, d, c, cur] = await Promise.all([
      listFreelanceJobs({ pendingOnly, client: client || undefined, currency: currency || undefined }),
      paidByDay(),
      listFreelanceClients(),
      listFreelanceCurrencies(),
    ]);
    setJobs(j);
    setDaily(d);
    setClients(c);
    setCurrencies(cur);
  }, [pendingOnly, client, currency]);

  useEffect(() => {
    void reload();
  }, [reload]);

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

  // Heatmap de los últimos 12 meses, filtrado por moneda.
  const {
    chartCur,
    heatCells,
    heatMonths,
    heatWeeks,
    heatStart,
    heatEnd,
    heatTotal,
  } = useMemo(() => {
    const byCur = new Map<string, Map<string, number>>();
    for (const r of daily) {
      if (!byCur.has(r.currency)) byCur.set(r.currency, new Map());
      byCur.get(r.currency)!.set(r.day, (byCur.get(r.currency)!.get(r.day) ?? 0) + r.total);
    }
    const cur = currency || [...byCur.keys()][0] || "";
    const series = byCur.get(cur) ?? new Map<string, number>();
    const keys = [...series.keys()].sort();
    if (keys.length === 0) {
      return {
        chartCur: cur,
        heatCells: [],
        heatMonths: [],
        heatWeeks: 0,
        heatStart: null,
        heatEnd: null,
        heatTotal: 0,
      };
    }

    const latest = atMidnight(parseDayKey(keys[keys.length - 1]));
    const today = atMidnight(new Date());
    const stale = today.getTime() - latest.getTime() > 365 * DAY_MS;
    const end =
      latest.getTime() > today.getTime() || stale ? latest : today;
    const start = addDays(end, -364);
    const weekStart = addDays(start, -start.getDay());
    const span = Math.round((end.getTime() - weekStart.getTime()) / DAY_MS) + 1;
    const weeks = Math.ceil(span / 7);

    const cells: HeatCell[] = [];
    for (let i = 0; i < weeks * 7; i++) {
      const date = addDays(weekStart, i);
      if (date.getTime() < start.getTime() || date.getTime() > end.getTime()) {
        continue;
      }
      const key = dayKey(date);
      cells.push({
        key,
        date,
        total: series.get(key) ?? 0,
        col: Math.floor(i / 7),
        row: date.getDay(),
      });
    }
    const total = cells.reduce((sum, c) => sum + c.total, 0);

    const months: { col: number; label: string }[] = [];
    let prevMonth = -1;
    let lastCol = -3;
    for (let col = 0; col < weeks; col++) {
      let first: Date | null = null;
      for (let row = 0; row < 7; row++) {
        const date = addDays(weekStart, col * 7 + row);
        if (date.getTime() >= start.getTime() && date.getTime() <= end.getTime()) {
          first = date;
          break;
        }
      }
      if (!first) continue;
      const month = first.getMonth();
      if (month !== prevMonth) {
        if (col - lastCol >= 3) {
          months.push({
            col,
            label:
              month === 0
                ? monthShortYear(locale, first)
                : monthShort(locale, first),
          });
          lastCol = col;
        }
        prevMonth = month;
      }
    }

    return {
      chartCur: cur,
      heatCells: cells,
      heatMonths: months,
      heatWeeks: weeks,
      heatStart: start,
      heatEnd: end,
      heatTotal: total,
    };
  }, [daily, currency, locale]);

  const hasChart = heatTotal > 0;
  const rangeLabel =
    heatStart && heatEnd
      ? `${monthShortYear(locale, heatStart)} – ${monthShortYear(
          locale,
          heatEnd,
        )}`
      : "";

  const money = (n: number, cur: string) =>
    `${n.toLocaleString(locale)} ${cur}`;

  return (
    <View title={t("payments.title")} onClose={close}>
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
          <h3 className="mb-2 text-[13px] font-semibold text-neutral-700">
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

        {/* Cobros por día */}
        <section className="min-h-48 flex-1">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h3 className="text-[13px] font-semibold text-neutral-700">
              {t("payments.heatmap")}
              {chartCur ? ` · ${chartCur}` : ""}
            </h3>
            {hasChart && (
              <span className="text-[11px] text-neutral-400">
                {rangeLabel} ·{" "}
                <span className="font-medium text-neutral-600">
                  {money(heatTotal, chartCur)}
                </span>
              </span>
            )}
          </div>
          {!hasChart ? (
            <p className="text-[13px] text-neutral-400">{t("payments.noPayments")}</p>
          ) : (
            <div className="rounded-xl border border-neutral-200 bg-white px-4 pb-3 pt-3">
              <PaymentsHeatmap
                cells={heatCells}
                months={heatMonths}
                weeks={heatWeeks}
                currency={chartCur}
                locale={locale}
                label={`${t("payments.heatmap")} · ${chartCur}`}
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <p className="text-[10.5px] text-neutral-400">
                  {t("payments.heatHint")}
                </p>
                <div className="flex items-center gap-1 text-[10px] text-neutral-400">
                  <span>{t("payments.less")}</span>
                  {HEAT_LEVEL_OPACITY.map((_, level) => (
                    <span
                      key={level}
                      className={`h-2.5 w-2.5 rounded-[2px] ${
                        level === 0
                          ? "bg-neutral-100"
                          : `bg-green-600 ${HEAT_LEVEL_CLASS[level]}`
                      }`}
                    />
                  ))}
                  <span>{t("payments.more")}</span>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </View>
  );
}
