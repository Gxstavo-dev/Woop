import { useEffect, useState } from "react";
import { Flame } from "lucide-react";
import { useT } from "../../i18n/useT";
import { weeklyGoalStatus, type WeeklyGoalStatus } from "../../lib/weeklyGoal";
import { useOpportunitiesStore } from "../../store/useOpportunities";

/** Barra de progreso de la meta semanal en el dashboard. */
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
    <div className="flex shrink-0 items-center gap-3 rounded-xl border border-neutral-200 px-4 py-2.5">
      <Flame
        size={15}
        className={done ? "text-orange-500" : "text-neutral-400"}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-neutral-600">
            {t("goal.title", { week: status.weekKey })}
          </span>
          <span className="text-neutral-500">
            {status.appliedThisWeek}/{status.goal}
            {status.streak > 0 && (
              <span className="ml-2 text-orange-500">
                {t("goal.streak", { count: status.streak })}
              </span>
            )}
          </span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-neutral-100">
          <div
            className={`h-full rounded-full transition-all ${done ? "bg-green-500" : "bg-blue-600"}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
