// Integraciones de escritorio: scheduler de notificaciones, atajo global de
// captura rápida, acciones de bandeja, cerrar-a-bandeja y refresco de datos.

import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
import {
  isRegistered,
  register,
  unregister,
} from "@tauri-apps/plugin-global-shortcut";
import { startNotificationScheduler } from "./notifications";
import { runBackup, shouldRunBackup, syncExternalCalendar } from "./backup";
import { getAllSettings } from "../db";
import { useSettingsStore } from "../store/useSettings";
import { useOpportunitiesStore } from "../store/useOpportunities";
import { useDrawerStore } from "../store/useDrawerStore";

const TRAY_ACTION = "woop:tray-action";
const DATA_CHANGED = "woop:data-changed";

export function useDesktopIntegrations() {
  const settings = useSettingsStore((s) => s.settings);
  const refresh = useOpportunitiesStore((s) => s.refresh);
  const refreshSettings = useSettingsStore((s) => s.refresh);
  const openCreate = useDrawerStore((s) => s.openCreate);
  const close = useDrawerStore((s) => s.close);

  // Scheduler de notificaciones nativas (eventos + seguimiento).
  useEffect(() => startNotificationScheduler(), []);

  // Respaldo automático: revisa cada minuto si toca (daily/weekly) y
  // sincroniza woop-eventos.ics en la carpeta elegida.
  useEffect(() => {
    let cancelled = false;
    let icsSynced = false;
    const check = async () => {
      try {
        const s = await getAllSettings();
        if (!s.backupDir) return;
        if (!icsSynced) {
          icsSynced = true;
          void syncExternalCalendar(s.backupDir);
        }
        if (shouldRunBackup(s.lastBackupAt, s.backupFrequency, new Date())) {
          await runBackup({ frequency: s.backupFrequency }).catch(console.error);
        }
      } catch { /* respaldo best-effort */ }
    };
    void check();
    const id = setInterval(() => {
      if (!cancelled) void check();
    }, 60_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  // Bandeja: "Nueva oferta" abre el formulario en la ventana principal.
  useEffect(() => {
    const unlisten = listen<string>(TRAY_ACTION, (e) => {
      if (e.payload === "new-offer") {
        close();
        openCreate();
      }
    });
    return () => {
      void unlisten.then((f) => f());
    };
  }, [openCreate, close]);

  // Otras ventanas (captura rápida) avisan cuando crean datos.
  useEffect(() => {
    const onChanged = () => void refresh();
    window.addEventListener(DATA_CHANGED, onChanged);
    return () => window.removeEventListener(DATA_CHANGED, onChanged);
  }, [refresh]);

  // Atajo global configurable → ventana de captura rápida.
  const shortcut = settings?.quickCaptureShortcut;
  useEffect(() => {
    if (!shortcut?.trim()) return;
    let cancelled = false;
    void (async () => {
      try {
        if (await isRegistered(shortcut)) await unregister(shortcut);
        if (cancelled) return;
        await register(shortcut, () => {
          void invoke("open_quick_capture").catch(console.error);
        });
      } catch (e) {
        console.error("atajo global no registrado:", shortcut, e);
      }
    })();
    return () => {
      cancelled = true;
      void unregister(shortcut).catch(() => {});
    };
  }, [shortcut]);

  // Cierre de ventana: "cerrar a la bandeja" (oculta) + respaldo "al cerrar".
  const closeToTray = settings?.closeToTray === true;
  useEffect(() => {
    const win = getCurrentWindow();
    if (win.label !== "main") return;
    const unlisten = win.onCloseRequested((e) => {
      if (closeToTray) {
        e.preventDefault();
        void win.hide();
      }
      // Respaldo "al cerrar": corre en ambos casos (ocultar o cerrar).
      void getAllSettings()
        .then((s) =>
          s.backupFrequency === "onclose" && s.backupDir
            ? runBackup({ frequency: "onclose" }).catch(console.error)
            : Promise.resolve(),
        )
        .catch(() => {});
    });
    return () => {
      void unlisten.then((f) => f());
    };
  }, [closeToTray]);

  // Los ajustes también se refrescan si cambia el archivo de settings.
  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);
}
