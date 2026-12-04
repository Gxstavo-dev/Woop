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

  // "Cerrar a la bandeja": intercepta el cierre de la ventana principal.
  const closeToTray = settings?.closeToTray === true;
  useEffect(() => {
    if (!closeToTray) return;
    const win = getCurrentWindow();
    if (win.label !== "main") return;
    const unlisten = win.onCloseRequested((e) => {
      e.preventDefault();
      void win.hide();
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
