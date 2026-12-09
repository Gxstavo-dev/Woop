// Scheduler de notificaciones nativas: revisa cada 30 s los eventos cuyo
// recordatorio ya venció y los seguimientos "sin respuesta" pendientes.
// Persiste en SQLite (event_notifications) / localStorage (follow-ups) para
// sobrevivir a reinicios y no repetir avisos.

import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from "@tauri-apps/plugin-notification";
import {
  collectDueNotifications,
  getAllSettings,
  listDueFreelance,
  listFollowUps,
  parseFollowUpStatuses,
} from "../db";
import { translate } from "../i18n/useT";
import { weeklyGoalStatus } from "./weeklyGoal";

const TICK_MS = 30_000;
const FOLLOWUP_STORE_KEY = "woop:followup-notified";

export type NotifyPermission = "granted" | "denied" | "default" | "unsupported";

export async function checkNotifyPermission(): Promise<NotifyPermission> {
  try {
    if (await isPermissionGranted()) return "granted";
    const res = await requestPermission();
    return res === "granted" ? "granted" : res === "denied" ? "denied" : "default";
  } catch {
    return "unsupported";
  }
}

function loadNotifiedSet(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(FOLLOWUP_STORE_KEY) ?? "[]"));
  } catch {
    return new Set();
  }
}

function saveNotifiedSet(set: Set<string>) {
  try {
    // Mantenerlo acotado: solo los últimos ~500 avisos.
    const arr = [...set].slice(-500);
    localStorage.setItem(FOLLOWUP_STORE_KEY, JSON.stringify(arr));
  } catch { /* almacenamiento lleno: se reintentará en el próximo ciclo */ }
}

async function tick(): Promise<void> {
  const settings = await getAllSettings();

  // --- Eventos con recordatorio ---
  const reminder = parseInt(settings.reminderMinutes, 10) || 0;
  if (reminder > 0 && (await isPermissionGranted())) {
    const due = await collectDueNotifications(reminder);
    for (const d of due) {
      const when = new Date(d.starts_at).toLocaleString();
      sendNotification({
        title: `woop — ${d.title}`,
        body: d.company_name
          ? `${d.company_name} · ${when}`
          : when,
      });
    }
    if (due.length) {
      // Refresca el calendario por si la ventana estaba oculta.
      window.dispatchEvent(new CustomEvent("woop:data-changed"));
    }
  }

  // --- Seguimiento automático (una notificación por ciclo de silencio) ---
  if (settings.followUpEnabled !== false) {
    const days = parseInt(settings.followUpDays, 10) || 7;
    const candidates = await listFollowUps(
      parseFollowUpStatuses(settings.followUpStatuses),
      days,
    );
    if (candidates.length && (await isPermissionGranted())) {
      const notified = loadNotifiedSet();
      let changed = false;
      for (const c of candidates) {
        // Clave por oportunidad + último contacto: si el usuario actúa
        // (nueva actividad), lastTouch cambia y vuelve a poder avisar.
        const key = `${c.opportunity.id}|${c.lastTouch}`;
        if (notified.has(key)) continue;
        notified.add(key);
        changed = true;
        sendNotification({
          title: translate("notify.followUpTitle"),
          body: translate("notify.followUpBody", {
            company: c.opportunity.company_name,
            days: c.daysSilent,
          }),
        });
      }
      if (changed) saveNotifiedSet(notified);
    }
  }

  // --- Vencimiento de cobros freelance (una vez al día por proyecto) ---
  if (await isPermissionGranted()) {
    try {
      const due = await listDueFreelance(3);
      const today = new Date().toISOString().slice(0, 10);
      const notified = loadNotifiedSet();
      let changed = false;
      for (const j of due) {
        const key = `freelance-due|${j.opportunity_id}|${j.due_date?.slice(0, 10)}|${today}`;
        if (notified.has(key)) continue;
        notified.add(key);
        changed = true;
        const daysLeft = Math.ceil(
          (new Date(j.due_date!).getTime() - Date.now()) / 86_400_000,
        );
        const client = j.client_name || j.company_name;
        sendNotification({
          title: translate("notify.paymentDueTitle"),
          body:
            daysLeft < 0
              ? translate("notify.paymentOverdue", {
                  client,
                  days: -daysLeft,
                })
              : translate("notify.paymentUpcoming", { client, days: daysLeft }),
        });
      }
      if (changed) saveNotifiedSet(notified);
    } catch { /* best-effort */ }
  }

  // --- Meta semanal: aviso el viernes si falta poco ---
  if (settings.weeklyGoalNotify === true && (await isPermissionGranted())) {
    try {
      const wg = await weeklyGoalStatus();
      if (wg.isFriday && wg.behind) {
        const key = `woop:weekly-goal-${wg.weekKey}`;
        if (!localStorage.getItem(key)) {
          localStorage.setItem(key, "1");
          sendNotification({
            title: translate("notify.weeklyGoalTitle"),
            body: translate("notify.weeklyGoalBody", {
              applied: wg.appliedThisWeek,
              goal: wg.goal,
            }),
          });
        }
      }
    } catch { /* la meta es best-effort */ }
  }
}

/** Arranca el scheduler; devuelve función para detenerlo. */
export function startNotificationScheduler(): () => void {
  void checkNotifyPermission(); // pide permiso la primera vez
  void tick();
  const id = setInterval(() => void tick().catch(console.error), TICK_MS);
  return () => clearInterval(id);
}
