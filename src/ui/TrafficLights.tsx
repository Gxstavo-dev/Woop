import { useT } from "../i18n/useT";
import { useSettingsStore } from "../store/useSettings";
import {
  controlsForOs,
  detectOs,
  type WindowAction,
} from "./windowControls";

async function runWindowAction(action: WindowAction) {
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const win = getCurrentWindow();
    if (action === "close") {
      const closeToTray =
        useSettingsStore.getState().settings?.closeToTray === true;
      if (closeToTray) {
        await win.close();
      } else {
        const { exit } = await import("@tauri-apps/plugin-process");
        await exit(0);
      }
    } else if (action === "minimize") await win.minimize();
    else await win.toggleMaximize();
  } catch {
    // Fuera de Tauri (preview web) no hay ventana que controlar.
  }
}

export default function TrafficLights() {
  const t = useT();
  const os = detectOs(navigator.userAgent);
  const controls = controlsForOs(os);
  return (
    <div
      data-os={os}
      className="flex shrink-0 items-center gap-[7px]"
    >
      {controls.map((control) => (
        <button
          key={control.action}
          onClick={() => void runWindowAction(control.action)}
          aria-label={t(control.labelKey)}
          title={t(control.labelKey)}
          className={`size-[11px] cursor-pointer rounded-full ${control.colorClass} shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.12)] transition-opacity hover:opacity-80`}
        />
      ))}
    </div>
  );
}
