import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, TrendingUp } from "lucide-react";
import { motion } from "motion/react";
import { useOpportunitiesStore } from "../store/useOpportunities";
import { useT, useLocale } from "../i18n/useT";
import CountUp from "../ui/CountUp";
import { fadeUp, softSpring } from "../ui/motion";

type Point = [number, number];

function smoothPath(points: Point[]): string {
  if (points.length < 2) return "";
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2[0]} ${p2[1]}`;
  }
  return d;
}

export default function Charts() {
  const t = useT();
  const locale = useLocale();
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
  const total = data.reduce((acc, d) => acc + d.value, 0);
  const max = Math.max(1, ...data.map((d) => d.value));
  const maxIndex = data.reduce(
    (best, d, i) => (d.value > data[best].value ? i : best),
    0,
  );

  const points: Point[] = data.map((d, i) => [
    (i / Math.max(1, data.length - 1)) * 100,
    38 - (d.value / max) * 30,
  ]);
  const line = smoothPath(points);
  const area = `${line} L 100 40 L 0 40 Z`;

  const nombreMes = new Date(view.year, view.month, 1).toLocaleDateString(
    locale,
    { month: "long" },
  );

  const shiftMonth = (delta: number) =>
    setView((v) => {
      const d = new Date(v.year, v.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  const monthKey = `${view.year}-${view.month}`;

  return (
    <motion.article
      variants={fadeUp}
      className="card flex h-full min-h-[280px] flex-col p-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="mono-label">{t("home.activity")}</p>
          <div className="mt-2 flex items-baseline gap-2.5">
            <CountUp value={total} className="metric" />
            <span className="flex items-center gap-1 text-[11px] text-neutral-400">
              <TrendingUp size={12} />
              <span className="capitalize">
                {nombreMes} {view.year}
              </span>
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            onClick={() => shiftMonth(-1)}
            aria-label={t("chart.prevMonth")}
            className="icon-btn"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            onClick={() => shiftMonth(1)}
            aria-label={t("chart.nextMonth")}
            className="icon-btn"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      <div className="relative mt-4 min-h-0 flex-1">
        <svg
          viewBox="0 0 100 40"
          preserveAspectRatio="none"
          className="h-full w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="woop-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--c-blue-600)" stopOpacity="0.22" />
              <stop offset="100%" stopColor="var(--c-blue-600)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {[10, 20, 30].map((y) => (
            <line
              key={y}
              x1="0"
              y1={y}
              x2="100"
              y2={y}
              stroke="var(--c-line)"
              strokeWidth="1"
              strokeDasharray="1 3"
              vectorEffect="non-scaling-stroke"
            />
          ))}

          <motion.path
            key={`area-${monthKey}`}
            d={area}
            fill="url(#woop-area)"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.15 }}
          />
          <motion.path
            key={`line-${monthKey}`}
            d={line}
            fill="none"
            stroke="var(--c-blue-600)"
            strokeWidth="2"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
          />
          {data[maxIndex] && points[maxIndex] && (
            <motion.circle
              key={`dot-${monthKey}`}
              cx={points[maxIndex][0]}
              cy={points[maxIndex][1]}
              r="2.4"
              fill="var(--c-white)"
              stroke="var(--c-blue-600)"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ ...softSpring, delay: 0.7 }}
            />
          )}
        </svg>

        <div className="mt-2 flex justify-between font-mono text-[9px] uppercase tracking-[0.1em] text-neutral-400">
          <span>01</span>
          <span>{String(Math.ceil(daysInMonth / 2)).padStart(2, "0")}</span>
          <span>{daysInMonth}</span>
        </div>
      </div>
    </motion.article>
  );
}
