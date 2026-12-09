import { useEffect, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import View from "../../ui/View";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useLocale, useT } from "../../i18n/useT";
import { statusMeta } from "../../domain/status";
import { fadeUp, stagger } from "../../ui/motion";
import {
  DEFAULT_STATS_FILTERS,
  getStats,
  type StatsFilters,
  type StatsRange,
  type StatsResult,
  type StatsTypeFilter,
} from "../../db";

const RANGES: StatsRange[] = ["7d", "30d", "90d", "all"];
const TYPES: StatsTypeFilter[] = ["all", "job", "freelance"];

function weekStart(key: string): Date {
  const [year, week] = key.split("-W").map(Number);
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const dow = jan4.getUTCDay() || 7;
  const monday = new Date(jan4);
  monday.setUTCDate(jan4.getUTCDate() - dow + 1 + (week - 1) * 7);
  return monday;
}

function isoWeekKey(d: Date): string {
  const date = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
  );
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(
    ((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
  );
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

function continuousWeeks(weekly: StatsResult["weekly"]) {
  if (weekly.length === 0) return [];
  const counts = new Map(weekly.map((w) => [w.week, w.count]));
  const last = weekStart(weekly[weekly.length - 1].week);
  return Array.from({ length: 12 }, (_, i) => {
    const date = new Date(last);
    date.setUTCDate(last.getUTCDate() - (11 - i) * 7);
    const key = isoWeekKey(date);
    return { key, date, count: counts.get(key) ?? 0 };
  });
}

function smoothPath(points: [number, number][]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M${points[0][0]},${points[0][1]}`;
  let d = `M${points[0][0].toFixed(2)},${points[0][1].toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  return d;
}

function CardHead({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="truncate text-[10.5px] font-medium text-neutral-500">
        {title}
      </h2>
      {right}
    </div>
  );
}

function Segmented({
  value,
  options,
  onChange,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex items-center gap-0.5 rounded-full border border-line bg-white p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`rounded-full px-2 py-1 text-[10px] leading-none transition-colors ${
            value === option.value
              ? "bg-neutral-900 text-white"
              : "text-neutral-400 hover:text-neutral-700"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function TrendPill({ value }: { value: number }) {
  return (
    <span
      className={`inline-flex h-[17px] items-center gap-1 rounded-full px-1.5 font-mono text-[9px] tabular-nums ${
        value > 0
          ? "bg-blue-600/10 text-blue-600"
          : "bg-neutral-100 text-neutral-500"
      }`}
    >
      {value > 0 ? "↑" : value < 0 ? "↓" : "·"}
      {Math.abs(value)}
    </span>
  );
}

function AreaChart({
  weeks,
  locale,
}: {
  weeks: { key: string; date: Date; count: number }[];
  locale: string;
}) {
  if (weeks.length === 0) return null;
  const max = Math.max(1, ...weeks.map((w) => w.count));
  const stepX = 100 / Math.max(1, weeks.length - 1);
  const points = weeks.map(
    (w, i) =>
      [i * stepX, 36 - (w.count / max) * 30] as [number, number],
  );
  const line = smoothPath(points);
  const area = `${line} L100,40 L0,40 Z`;
  return (
    <div>
      <svg
        viewBox="0 0 100 40"
        preserveAspectRatio="none"
        className="mt-3 h-24 w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="stats-area-fill" x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor="var(--c-blue-600)"
              stopOpacity="0.28"
            />
            <stop
              offset="100%"
              stopColor="var(--c-blue-600)"
              stopOpacity="0"
            />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#stats-area-fill)" />
        <path
          d={line}
          fill="none"
          stroke="var(--c-blue-600)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="mt-1.5 flex gap-1">
        {weeks.map((w, i) => {
          const month = w.date.toLocaleDateString(locale, { month: "short" });
          const prev =
            i > 0
              ? weeks[i - 1].date.toLocaleDateString(locale, { month: "short" })
              : null;
          return (
            <span
              key={w.key}
              className="min-w-0 flex-1 text-center text-[9px] uppercase tracking-[0.06em] text-neutral-400"
            >
              {i === 0 || month !== prev ? month : ""}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export default function StatsDrawer() {
  const t = useT();
  const locale = useLocale();
  const { close } = useDrawerStore();

  const [filters, setFilters] = useState<StatsFilters>(DEFAULT_STATS_FILTERS);
  const [stats, setStats] = useState<StatsResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    getStats(filters)
      .then(setStats)
      .catch(() => setStats(null))
      .finally(() => setLoading(false));
  }, [filters]);

  const rate = (v: number | null) => (v === null ? "—" : `${v}%`);

  const weeks = continuousWeeks(stats?.weekly ?? []);
  const weekCounts = weeks.map((w) => w.count);
  const totalWeeks = weekCounts.reduce((sum, c) => sum + c, 0);
  const maxWeek = Math.max(1, ...weekCounts);
  const avgWeek = weeks.length
    ? (totalWeeks / weeks.length).toLocaleString(locale, {
        maximumFractionDigits: 1,
      })
    : "0";
  const currentWeek = weeks[weeks.length - 1]?.count ?? 0;
  const previousWeek = weeks[weeks.length - 2]?.count ?? 0;
  const weekDelta = currentWeek - previousWeek;
  const hired = stats?.funnel.find((f) => f.stage === "hired")?.count ?? 0;
  const funnelTotal = stats?.funnel[0]?.count ?? 0;
  const sources = stats?.sources.slice(0, 6) ?? [];
  const moreSources = (stats?.sources.length ?? 0) - sources.length;
  const maxSource = stats ? Math.max(1, ...stats.sources.map((s) => s.count)) : 1;

  const rates = stats
    ? [
        {
          label: t("stats.responseRate"),
          value: stats.responseRate,
          accent: false,
        },
        {
          label: t("stats.interviewShort"),
          value: stats.interviewRate,
          accent: false,
        },
        {
          label: t("stats.successShort"),
          value: stats.successRate,
          accent: true,
        },
      ]
    : [];

  return (
    <View title={t("nav.stats")} onClose={close}>
      <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto p-5">
        <motion.div
          variants={fadeUp}
          initial="hidden"
          animate="show"
          className="flex shrink-0 flex-wrap items-end justify-between gap-3"
        >
          <div>
            <h1 className="text-[26px] font-light leading-none tracking-[-0.04em] text-neutral-900">
              {t("stats.overview")}
            </h1>
            <p className="mt-2 flex items-center gap-1.5 text-[10.5px] text-neutral-400">
              {stats ? (
                <>
                  <span
                    className={`size-1.5 rounded-full ${
                      hired > 0 ? "bg-green-500" : "bg-neutral-300"
                    }`}
                  />
                  {t("stats.overviewSub", {
                    applied: stats.applied,
                    hired,
                  })}
                </>
              ) : (
                t("common.loading")
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Segmented
              value={filters.range}
              onChange={(v) =>
                setFilters((f) => ({ ...f, range: v as StatsRange }))
              }
              options={RANGES.map((r) => ({
                value: r,
                label: t(`stats.range.${r}`),
              }))}
            />
            <Segmented
              value={filters.type}
              onChange={(v) =>
                setFilters((f) => ({ ...f, type: v as StatsTypeFilter }))
              }
              options={TYPES.map((ty) => ({
                value: ty,
                label: t(`stats.type.${ty}`),
              }))}
            />
            {loading && (
              <span className="text-[10.5px] text-neutral-400">
                {t("common.loading")}
              </span>
            )}
          </div>
        </motion.div>

        {stats && (
          <motion.div
            variants={stagger}
            initial="hidden"
            animate="show"
            className="grid shrink-0 grid-cols-1 gap-2.5 xl:grid-cols-3"
          >
            <motion.section
              variants={fadeUp}
              className="rounded-2xl border border-line bg-white p-4 xl:col-span-2"
            >
              <CardHead
                title={t("stats.weekly")}
                right={
                  <span className="font-mono text-[9.5px] tabular-nums text-neutral-400">
                    {t("stats.weeksTotal", { count: totalWeeks })}
                  </span>
                }
              />
              <div className="mt-1 flex items-start justify-between gap-3">
                <div>
                  <p className="text-[34px] font-light leading-none tracking-[-0.04em] tabular-nums text-neutral-900">
                    {totalWeeks}
                  </p>
                  <p className="mt-1.5 text-[9.5px] text-neutral-400">
                    {t("stats.weekSummary", {
                      max: maxWeek,
                      avg: avgWeek,
                    })}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-600/10 px-2 py-1 text-[9.5px] font-medium text-blue-600">
                  <span className="size-1 rounded-full bg-blue-600" />
                  {currentWeek} {t("stats.thisWeek")}
                </span>
              </div>
              {totalWeeks === 0 ? (
                <p className="py-12 text-center text-[11px] text-neutral-400">
                  {t("stats.empty")}
                </p>
              ) : (
                <AreaChart weeks={weeks} locale={locale} />
              )}
            </motion.section>

            <motion.section
              variants={fadeUp}
              className="flex flex-col rounded-2xl border border-line bg-white p-4"
            >
              <CardHead title={t("stats.rates")} />
              <div className="mt-3 flex flex-col gap-3.5">
                {rates.map((r) => (
                  <div key={r.label}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[10px] text-neutral-400">
                        {r.label}
                      </span>
                      <span
                        className={`text-[17px] font-light tabular-nums ${
                          r.accent ? "text-blue-600" : "text-neutral-900"
                        }`}
                      >
                        {rate(r.value)}
                      </span>
                    </div>
                    <div className="mt-2 h-px bg-line">
                      <div
                        className={`h-px ${
                          r.accent ? "bg-blue-600" : "bg-neutral-900"
                        }`}
                        style={{
                          width: `${r.value === null ? 0 : Math.min(100, r.value)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-auto pt-3 text-[9px] text-neutral-400">
                {t("stats.ratesFoot", { count: stats.applied })}
              </p>
            </motion.section>

            <motion.section
              variants={fadeUp}
              className="rounded-2xl border border-line bg-white p-4 xl:col-span-2"
            >
              <CardHead title={t("stats.funnel")} />
              <div className="mt-3 flex flex-col gap-3">
                {stats.funnel.map((f) => {
                  const pct =
                    funnelTotal > 0
                      ? Math.round((f.count / funnelTotal) * 100)
                      : 0;
                  return (
                    <div key={f.stage}>
                      <div className="flex items-center gap-2">
                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                          <span
                            className={`size-1.5 shrink-0 rounded-full ${statusMeta(f.stage).dotClass}`}
                          />
                          <span className="truncate text-[11px] text-neutral-600">
                            {t(`status.${f.stage}`)}
                          </span>
                        </div>
                        <span className="w-9 shrink-0 text-right font-mono text-[9.5px] tabular-nums text-neutral-400">
                          {f.pctFromPrev === null ? "" : `${f.pctFromPrev}%`}
                        </span>
                        <span className="w-6 shrink-0 text-right font-mono text-[10.5px] tabular-nums text-neutral-700">
                          {f.count}
                        </span>
                      </div>
                      <div className="relative mt-2 h-1.5">
                        <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-line" />
                        <div
                          className="absolute left-0 top-1/2 h-px -translate-y-1/2 bg-neutral-900"
                          style={{ width: `${pct}%` }}
                        />
                        {pct > 0 && (
                          <span
                            className="absolute top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-neutral-900"
                            style={{ left: `calc(${pct}% - 3px)` }}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.section>

            <motion.section
              variants={fadeUp}
              className="rounded-2xl border border-line bg-white p-4"
            >
              <CardHead title={t("stats.sources")} />
              {sources.length ? (
                <>
                  <ul className="mt-1 divide-y divide-line">
                    {sources.map((s, i) => {
                      const sourceLabel = s.domain || t("stats.noLink");
                      return (
                      <li
                        key={s.domain || "no-link"}
                        className="flex items-center gap-2 py-1.5"
                      >
                        <span
                          title={sourceLabel}
                          className="min-w-0 flex-1 truncate text-[10.5px] text-neutral-600"
                        >
                          {sourceLabel}
                        </span>
                        <span className="relative h-px w-10 shrink-0 bg-line">
                          <span
                            className={`absolute inset-y-0 left-0 ${
                              i === 0 ? "bg-blue-600" : "bg-neutral-400"
                            }`}
                            style={{
                              width: `${Math.max(
                                8,
                                Math.round((s.count / maxSource) * 100),
                              )}%`,
                            }}
                          />
                        </span>
                        <span className="w-4 shrink-0 text-right font-mono text-[10px] tabular-nums text-neutral-400">
                          {s.count}
                        </span>
                      </li>
                      );
                    })}
                  </ul>
                  {moreSources > 0 && (
                    <p className="mt-2 border-t border-line pt-2 text-[9px] text-neutral-400">
                      {t("stats.moreSources", { count: moreSources })}
                    </p>
                  )}
                </>
              ) : (
                <p className="py-3 text-[10.5px] text-neutral-400">
                  {t("stats.empty")}
                </p>
              )}
            </motion.section>

            <motion.section
              variants={fadeUp}
              className="rounded-2xl border border-line bg-white p-4"
            >
              <CardHead
                title={t("stats.thisWeekTitle")}
                right={<TrendPill value={weekDelta} />}
              />
              <p className="mt-2 text-[30px] font-light leading-none tracking-[-0.04em] tabular-nums text-neutral-900">
                {currentWeek}
              </p>
              <div className="mt-3 flex h-14 items-end gap-1">
                {weeks.map((w, i) => {
                  const last = i === weeks.length - 1;
                  return (
                    <div
                      key={w.key}
                      title={`${w.key} · ${w.count}`}
                      className="flex flex-1 flex-col items-center justify-end gap-0.5"
                    >
                      <span
                        className={`size-1 rounded-full ${
                          last
                            ? "bg-blue-600"
                            : w.count > 0
                              ? "bg-neutral-500"
                              : "bg-neutral-200"
                        }`}
                      />
                      {w.count > 0 && (
                        <span
                          className={`w-0.5 rounded-full ${
                            last ? "bg-blue-600" : "bg-neutral-400"
                          }`}
                          style={{
                            height: `${Math.max(
                              2,
                              Math.round((w.count / maxWeek) * 44),
                            )}px`,
                          }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="mt-2 flex justify-between text-[9px] uppercase tracking-[0.06em] text-neutral-400">
                <span>
                  {weeks[0]?.date.toLocaleDateString(locale, {
                    month: "short",
                  })}
                </span>
                <span>
                  {weeks[weeks.length - 1]?.date.toLocaleDateString(locale, {
                    month: "short",
                  })}
                </span>
              </div>
            </motion.section>

            <motion.section
              variants={fadeUp}
              className="flex flex-col rounded-2xl border border-line bg-white p-4"
            >
              <CardHead title={t("stats.response")} />
              <div className="mt-2 grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[28px] font-light leading-none tracking-[-0.04em] tabular-nums text-neutral-900">
                    {stats.avgDaysToResponse ?? "—"}
                    {stats.avgDaysToResponse !== null && (
                      <span className="ml-1 text-[10px] font-normal tracking-normal text-neutral-400">
                        {t("stats.dayUnit")}
                      </span>
                    )}
                  </p>
                  <p className="mt-1.5 text-[9.5px] text-neutral-400">
                    {t("stats.avgShort")}
                  </p>
                </div>
                <div className="border-l border-line pl-3">
                  <p className="text-[28px] font-light leading-none tracking-[-0.04em] tabular-nums text-neutral-900">
                    {stats.medianDaysToResponse ?? "—"}
                    {stats.medianDaysToResponse !== null && (
                      <span className="ml-1 text-[10px] font-normal tracking-normal text-neutral-400">
                        {t("stats.dayUnit")}
                      </span>
                    )}
                  </p>
                  <p className="mt-1.5 text-[9.5px] text-neutral-400">
                    {t("stats.medianShort")}
                  </p>
                </div>
              </div>
              <p className="mt-auto pt-3 text-[9px] text-neutral-400">
                {t("stats.sinceApplied")}
              </p>
            </motion.section>

            <motion.section
              variants={fadeUp}
              className="rounded-2xl border border-line bg-white p-4"
            >
              <CardHead title={t("stats.salariesShort")} />
              {stats.salaries.length ? (
                <ul className="mt-1 divide-y divide-line">
                  {stats.salaries.map((s) => (
                    <li
                      key={s.currency}
                      className="flex items-center justify-between gap-2 py-1.5"
                    >
                      <span className="text-[10.5px] text-neutral-600">
                        {s.currency}
                        <span className="ml-1 text-[9.5px] text-neutral-400">
                          {t("stats.perMonth")}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-baseline gap-1.5">
                        <span className="font-mono text-[11.5px] tabular-nums text-neutral-900">
                          {s.avgMonthly.toLocaleString(locale)}
                        </span>
                        <span className="pill-muted">{s.count}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-3 text-[10.5px] text-neutral-400">
                  {t("stats.empty")}
                </p>
              )}
              <p className="mt-2 border-t border-line pt-2 text-[8.5px] leading-relaxed text-neutral-400">
                {t("stats.salaryNote")}
              </p>
            </motion.section>
          </motion.div>
        )}
      </div>
    </View>
  );
}
