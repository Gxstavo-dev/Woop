import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Drawer from "../drawer/Drawer";
import StyledSelect from "../fields/StyledSelect";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useT, useCssVar } from "../../i18n/useT";
import {
  DEFAULT_STATS_FILTERS,
  getStats,
  type StatsFilters,
  type StatsRange,
  type StatsResult,
  type StatsTypeFilter,
} from "../../db";
import { statusMeta } from "../../domain/status";

const RANGES: StatsRange[] = ["7d", "30d", "90d", "all"];
const TYPES: StatsTypeFilter[] = ["all", "job", "freelance"];

export default function StatsDrawer() {
  const t = useT();
  const cv = useCssVar();
  const { view, close } = useDrawerStore();
  const open = view === "stats";

  const [filters, setFilters] = useState<StatsFilters>(DEFAULT_STATS_FILTERS);
  const [stats, setStats] = useState<StatsResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    getStats(filters)
      .then(setStats)
      .catch(() => setStats(null))
      .finally(() => setLoading(false));
  }, [open, filters]);

  const tooltipStyle = {
    background: cv("--c-white"),
    border: `1px solid ${cv("--c-neutral-200")}`,
    borderRadius: 8,
    fontSize: 12,
    color: cv("--c-neutral-900"),
  } as const;

  const rate = (v: number | null) => (v === null ? "—" : `${v}%`);

  const cards: [string, string][] = stats
    ? [
        [t("stats.applied"), String(stats.applied)],
        [t("stats.responseRate"), rate(stats.responseRate)],
        [t("stats.interviewRate"), rate(stats.interviewRate)],
        [t("stats.successRate"), rate(stats.successRate)],
        [
          t("stats.avgResponse"),
          stats.avgDaysToResponse === null
            ? "—"
            : t("stats.days", { days: stats.avgDaysToResponse }),
        ],
        [
          t("stats.medianResponse"),
          stats.medianDaysToResponse === null
            ? "—"
            : t("stats.days", { days: stats.medianDaysToResponse }),
        ],
      ]
    : [];

  const funnelData =
    stats?.funnel.map((f) => ({
      name: t(`status.${f.stage}`),
      count: f.count,
      pct: f.pctFromPrev,
      fill: cv(statusMeta(f.stage).colorVar),
    })) ?? [];

  const weeklyData =
    stats?.weekly.map((w) => ({ name: w.week.replace(/-W/, " W"), count: w.count })) ?? [];

  return (
    <Drawer
      open={open}
      onClose={close}
      variant="center"
      width={980}
      title={t("nav.stats")}
      className="h-[85vh]"
    >
      <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto p-5">
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <StyledSelect
            value={filters.range}
            onChange={(v) => setFilters((f) => ({ ...f, range: v as StatsRange }))}
            options={RANGES.map((r) => ({ value: r, label: t(`stats.range.${r}`) }))}
            className="w-32"
          />
          <StyledSelect
            value={filters.type}
            onChange={(v) =>
              setFilters((f) => ({ ...f, type: v as StatsTypeFilter }))
            }
            options={TYPES.map((ty) => ({ value: ty, label: t(`stats.type.${ty}`) }))}
            className="w-36"
          />
          {loading && <span className="text-[12px] text-neutral-400">{t("common.loading")}</span>}
        </div>

        {stats && (
          <>
            <div className="grid shrink-0 grid-cols-3 gap-2 sm:grid-cols-6">
              {cards.map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-xl border border-neutral-200 px-3 py-2"
                >
                  <p className="text-[11px] text-neutral-500">{label}</p>
                  <p className="text-lg font-medium">{value}</p>
                </div>
              ))}
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
              <section className="flex min-h-56 flex-col rounded-xl border border-neutral-200 p-3">
                <h2 className="mb-2 text-[13px] font-medium">{t("stats.funnel")}</h2>
                <div className="min-h-0 flex-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={funnelData}
                      layout="vertical"
                      margin={{ top: 0, right: 30, bottom: 0, left: 10 }}
                    >
                      <CartesianGrid horizontal={false} strokeDasharray="3 6" stroke={cv("--c-neutral-300")} />
                      <XAxis type="number" hide allowDecimals={false} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={110}
                        tick={{ fill: cv("--c-neutral-600"), fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(v, _n, item) => [
                          `${v}${item?.payload?.pct != null ? ` (${item.payload.pct}%)` : ""}`,
                          t("stats.count"),
                        ]}
                      />
                      <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={18}>
                        {funnelData.map((d, i) => (
                          <Cell key={i} fill={d.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="flex min-h-56 flex-col rounded-xl border border-neutral-200 p-3">
                <h2 className="mb-2 text-[13px] font-medium">{t("stats.weekly")}</h2>
                <div className="min-h-0 flex-1">
                  {weeklyData.length ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={weeklyData} margin={{ top: 5, right: 10, bottom: 0, left: -20 }}>
                        <CartesianGrid vertical={false} strokeDasharray="3 6" stroke={cv("--c-neutral-300")} />
                        <XAxis dataKey="name" tick={{ fill: cv("--c-neutral-500"), fontSize: 10 }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fill: cv("--c-neutral-500"), fontSize: 10 }} axisLine={false} tickLine={false} width={30} />
                        <Tooltip contentStyle={tooltipStyle} />
                        <Bar dataKey="count" fill={cv("--c-blue-600")} radius={[4, 4, 0, 0]} barSize={18} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-[12px] text-neutral-400">{t("stats.empty")}</p>
                  )}
                </div>
              </section>

              <section className="flex min-h-40 flex-col rounded-xl border border-neutral-200 p-3">
                <h2 className="mb-2 text-[13px] font-medium">{t("stats.sources")}</h2>
                {stats.sources.length ? (
                  <ul className="flex flex-col gap-1">
                    {stats.sources.map((s) => (
                      <li key={s.domain} className="flex items-center justify-between text-[12px]">
                        <span className="truncate text-neutral-700">{s.domain}</span>
                        <span className="text-neutral-500">{s.count}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[12px] text-neutral-400">{t("stats.empty")}</p>
                )}
              </section>

              <section className="flex min-h-40 flex-col rounded-xl border border-neutral-200 p-3">
                <h2 className="mb-2 text-[13px] font-medium">{t("stats.salaries")}</h2>
                {stats.salaries.length ? (
                  <ul className="flex flex-col gap-1">
                    {stats.salaries.map((s) => (
                      <li key={s.currency} className="flex items-center justify-between text-[12px]">
                        <span className="text-neutral-700">
                          {s.currency} · {t("stats.perMonth")}
                        </span>
                        <span className="text-neutral-900">
                          {s.avgMonthly.toLocaleString()} ({s.count})
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[12px] text-neutral-400">{t("stats.empty")}</p>
                )}
                <p className="mt-auto pt-2 text-[11px] text-neutral-400">
                  {t("stats.salaryNote")}
                </p>
              </section>
            </div>
          </>
        )}
      </div>
    </Drawer>
  );
}
