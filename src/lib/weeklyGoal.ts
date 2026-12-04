// Meta semanal de postulaciones: progreso, racha y aviso del viernes.

import { getDb } from "../db/client";
import { getSetting } from "../db/settings";

export interface WeeklyGoalStatus {
  /** ISO week key "2026-W03". */
  weekKey: string;
  appliedThisWeek: number;
  goal: number;
  /** Semanas consecutivas (incl. actual si se cumplió) con meta alcanzada. */
  streak: number;
  /** true si hoy es viernes. */
  isFriday: boolean;
  behind: boolean;
}

export function isoWeekKey(d: Date): string {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/** ISO week key de hace `weeksBack` semanas. */
export function weekKeyOffset(weeksBack: number, from = new Date()): string {
  const d = new Date(from);
  d.setDate(d.getDate() - weeksBack * 7);
  return isoWeekKey(d);
}

export async function weeklyGoalStatus(): Promise<WeeklyGoalStatus> {
  const db = await getDb();
  const goal = parseInt(await getSetting("weeklyGoal"), 10) || 5;
  const rows = await db.select<{ applied_at: string | null; created_at: string }[]>(
    "SELECT applied_at, created_at FROM opportunities",
  );

  // Cuenta postulaciones por semana ISO (applied_at, fallback created_at).
  const perWeek = new Map<string, number>();
  for (const r of rows) {
    const d = new Date(r.applied_at ?? r.created_at);
    if (Number.isNaN(d.getTime())) continue;
    const w = isoWeekKey(d);
    perWeek.set(w, (perWeek.get(w) ?? 0) + 1);
  }

  const now = new Date();
  const weekKey = isoWeekKey(now);
  const appliedThisWeek = perWeek.get(weekKey) ?? 0;

  // Racha: semanas consecutivas hacia atrás con >= goal (la semana actual
  // cuenta solo si ya se cumplió; si no, la racha se mide hasta la anterior).
  let streak = 0;
  let back = appliedThisWeek >= goal ? 0 : 1;
  for (; back < 520; back++) {
    const w = weekKeyOffset(back, now);
    if ((perWeek.get(w) ?? 0) >= goal) streak++;
    else break;
  }

  return {
    weekKey,
    appliedThisWeek,
    goal,
    streak,
    isFriday: now.getDay() === 5,
    behind: appliedThisWeek < goal,
  };
}
