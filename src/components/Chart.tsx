import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useOpportunitiesStore } from "../store/useOpportunities";
import { useT, useLocale, useCssVar } from "../i18n/useT";

export default function Charts({ variant = "line" }: { variant?: string }) {
  const t = useT();
  const locale = useLocale();
  const cv = useCssVar();
  const [view, setView] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const activity = useOpportunitiesStore((s) => s.activity);
  const loadActivity = useOpportunitiesStore((s) => s.loadActivity);

  useEffect(() => {
    loadActivity(view.year, view.month);
  }, [view, loadActivity]);

  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
  const counts = new Map(activity.map((a) => [a.day, a.count]));
  const data = Array.from({ length: daysInMonth }, (_, i) => ({
    day: i + 1,
    value: counts.get(i + 1) ?? 0,
  }));

  const nombreMes = new Date(view.year, view.month, 1).toLocaleDateString(
    locale,
    { month: "long" },
  );
  const ticks = Array.from({ length: daysInMonth }, (_, i) => i + 1).filter(
    (d) => d % 5 === 0 || d === daysInMonth,
  );

  const shiftMonth = (delta: number) =>
    setView((v) => {
      const d = new Date(v.year, v.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  const tooltipStyle = {
    background: cv("--c-white"),
    border: `1px solid ${cv("--c-neutral-200")}`,
    borderRadius: 8,
    fontSize: 12,
    color: cv("--c-neutral-900"),
    boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
  } as const;
  const labelFmt = (d: unknown) =>
    t("chart.tooltipDay", { day: String(d), month: nombreMes });
  const fmtVal = (v: unknown): [React.ReactNode, string] => [
    String(v ?? ""),
    t("chart.tooltipSeries"),
  ];

  return (
    <section className="h-full min-w-0 flex-1 flex flex-col p-3 gap-3">
      <div className="flex items-center justify-between shrink-0">
        <h1 className="text-sm font-medium capitalize">
          {t("chart.title")}{" "}
          <span className="font-normal text-neutral-500">
            · {nombreMes} {view.year}
          </span>
        </h1>
        <div className="flex items-center gap-1 text-neutral-400">
          <button
            onClick={() => shiftMonth(-1)}
            aria-label={t("chart.prevMonth")}
            className="cursor-pointer rounded-lg p-1 hover:bg-neutral-100 hover:text-neutral-900"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            onClick={() => shiftMonth(1)}
            aria-label={t("chart.nextMonth")}
            className="cursor-pointer rounded-lg p-1 hover:bg-neutral-100 hover:text-neutral-900"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
      <div className="min-h-0 w-full flex-1">
        {variant === "dots" ? (
          <DotsHeatmap data={data} />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {variant === "bars" ? (
              <BarChart
                data={data}
                margin={{ top: 10, right: 10, bottom: 0, left: 10 }}
              >
                <CartesianGrid
                  vertical={false}
                  strokeDasharray="3 6"
                  stroke={cv("--c-neutral-300")}
                />
                <XAxis
                  dataKey="day"
                  ticks={ticks}
                  tickFormatter={(d) => `${d}`}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: cv("--c-neutral-500"), fontSize: 11 }}
                />
                <YAxis
                  hide
                  tickCount={5}
                  allowDecimals={false}
                  domain={[0, "dataMax + 1"]}
                />
                <Tooltip
                  cursor={{ fill: cv("--c-neutral-100") }}
                  contentStyle={tooltipStyle}
                  labelFormatter={labelFmt}
                  formatter={fmtVal}
                />
                <Bar
                  dataKey="value"
                  fill={cv("--c-blue-600")}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={14}
                />
              </BarChart>
            ) : (
              <LineChart
                data={data}
                margin={{ top: 10, right: 10, bottom: 0, left: 10 }}
              >
                <CartesianGrid
                  vertical={false}
                  strokeDasharray="3 6"
                  stroke={cv("--c-neutral-300")}
                />
                <XAxis
                  dataKey="day"
                  ticks={ticks}
                  tickFormatter={(d) => `${d}`}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: cv("--c-neutral-500"), fontSize: 11 }}
                />
                <YAxis
                  hide
                  tickCount={5}
                  allowDecimals={false}
                  domain={[0, "dataMax + 1"]}
                />
                <Tooltip
                  cursor={{
                    stroke: cv("--c-neutral-300"),
                    strokeDasharray: "3 3",
                  }}
                  contentStyle={tooltipStyle}
                  labelFormatter={labelFmt}
                  formatter={fmtVal}
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke={cv("--c-neutral-900")}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{
                    r: 4,
                    fill: cv("--c-neutral-900"),
                    stroke: cv("--c-app"),
                    strokeWidth: 2,
                  }}
                />
              </LineChart>
            )}
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}

/** Heatmap estilo GitHub: cada celda es un día, intensidad = aplicaciones. */
function DotsHeatmap({ data }: { data: { day: number; value: number }[] }) {
  const cv = useCssVar();
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="h-full w-full overflow-auto">
      <div
        className="grid gap-1"
        style={{ gridTemplateColumns: "repeat(7, minmax(0,1fr))" }}
      >
        {data.map((d) => {
          const level = d.value === 0 ? 0 : Math.min(4, Math.ceil((d.value / max) * 4));
          const op = [0.12, 0.3, 0.55, 0.8, 1][level];
          return (
            <div
              key={d.day}
              title={`${d.day}: ${d.value}`}
              className="aspect-square rounded-[4px]"
              style={{
                background: cv("--c-blue-600"),
                opacity: op,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
