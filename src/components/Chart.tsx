import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useOpportunitiesStore } from "../store/useOpportunities";

export default function Charts() {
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
    "es",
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

  return (
    <section className="h-full min-w-0 flex-1 flex flex-col p-3 gap-3">
      <div className="flex items-center justify-between shrink-0">
        <h1 className="text-sm font-medium capitalize">
          Actividad de oportunidades{" "}
          <span className="font-normal text-neutral-500">
            · {nombreMes} {view.year}
          </span>
        </h1>
        <div className="flex items-center gap-1 text-neutral-400">
          <button
            onClick={() => shiftMonth(-1)}
            aria-label="Mes anterior"
            className="cursor-pointer rounded-lg p-1 hover:bg-neutral-100 hover:text-neutral-900"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            onClick={() => shiftMonth(1)}
            aria-label="Mes siguiente"
            className="cursor-pointer rounded-lg p-1 hover:bg-neutral-100 hover:text-neutral-900"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
      <div className="min-h-0 w-full flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 10, right: 10, bottom: 0, left: 10 }}
          >
            <CartesianGrid
              vertical={false}
              strokeDasharray="3 6"
              stroke="#3a3a3a"
            />

            <XAxis
              dataKey="day"
              ticks={ticks}
              tickFormatter={(d) => `${d}`}
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#737373", fontSize: 11 }}
            />

            <YAxis
              hide
              tickCount={5}
              allowDecimals={false}
              domain={[0, "dataMax + 1"]}
            />

            <Tooltip
              cursor={{ stroke: "#d4d4d4", strokeDasharray: "3 3" }}
              contentStyle={{
                background: "#ffffff",
                border: "1px solid #e5e5e5",
                borderRadius: 8,
                fontSize: 12,
                color: "#171717",
                boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
              }}
              labelFormatter={(d) => `${d} de ${nombreMes}`}
              formatter={(v) => [v, "Oportunidades"]}
            />

            <Line
              type="monotone"
              dataKey="value"
              stroke="#171717"
              strokeWidth={2}
              dot={false}
              activeDot={{
                r: 4,
                fill: "#171717",
                stroke: "#ffffff",
                strokeWidth: 2,
              }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
