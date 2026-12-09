import { useEffect, useState } from "react";
import { Flame } from "lucide-react";
import { motion } from "motion/react";
import { useT } from "../../i18n/useT";
import { weeklyGoalStatus, type WeeklyGoalStatus } from "../../lib/weeklyGoal";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import CountUp from "../../ui/CountUp";
import { fadeUp } from "../../ui/motion";

const R = 34;
const C = 2 * Math.PI * R;

/** Meta semanal del dashboard como gauge circular. */
export default function WeeklyGoalBar() {
  const t = useT();
  const opportunities = useOpportunitiesStore((s) => s.opportunities);
  const [status, setStatus] = useState<WeeklyGoalStatus | null>(null);

  useEffect(() => {
    void weeklyGoalStatus().then(setStatus).catch(() => {});
  }, [opportunities]);

  if (!status) return null;
  const pct = Math.min(100, Math.round((status.appliedThisWeek / status.goal) * 100));
  const done = status.appliedThisWeek >= status.goal;

  return (
    <motion.article variants={fadeUp} className="card flex h-full flex-col p-5">
      <header className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[13px] font-medium">{t("home.goal")}</h2>
          <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-neutral-400">
            {status.weekKey}
          </p>
        </div>
        {status.streak > 0 && (
          <span className="chip bg-peach-100 text-peach-700">
            <Flame size={10} />
            {t("goal.streak", { count: status.streak })}
          </span>
        )}
      </header>

      <div className="flex flex-1 items-center gap-5 py-2">
        <div className="relative shrink-0">
          <svg viewBox="0 0 80 80" className="size-24 -rotate-90">
            <circle
              cx="40"
              cy="40"
              r={R}
              fill="none"
              stroke="var(--c-neutral-200)"
              strokeWidth="7"
            />
            <motion.circle
              cx="40"
              cy="40"
              r={R}
              fill="none"
              stroke={done ? "var(--c-green-500)" : "var(--c-blue-600)"}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={C}
              initial={{ strokeDashoffset: C }}
              animate={{ strokeDashoffset: C * (1 - pct / 100) }}
              transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="flex items-baseline leading-none">
              <CountUp value={pct} className="text-[24px] font-semibold tracking-[-0.04em]" />
              <span className="text-[12px] text-neutral-400">%</span>
            </span>
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[12px] text-neutral-500">
            <span className="text-[15px] font-semibold text-neutral-900">
              {status.appliedThisWeek}
            </span>{" "}
            / {status.goal}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-neutral-400">
            {t("goal.settingsTitle")}
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-neutral-100">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 1, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
              className={`h-full rounded-full ${done ? "bg-green-500" : "bg-blue-600"}`}
            />
          </div>
        </div>
      </div>
    </motion.article>
  );
}
