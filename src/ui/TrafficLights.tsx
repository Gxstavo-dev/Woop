import { useT } from "../i18n/useT";

type Action = "close" | "minimize" | "maximize";

async function runWindowAction(action: Action) {
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const win = getCurrentWindow();
    if (action === "close") await win.close();
    else if (action === "minimize") await win.minimize();
    else await win.toggleMaximize();
  } catch {
    // Fuera de Tauri (preview web) no hay ventana que controlar.
  }
}

const DOTS: { action: Action; className: string; labelKey: `window.${Action}` }[] = [
  { action: "close", className: "bg-[#ff5f57]", labelKey: "window.close" },
  { action: "minimize", className: "bg-[#febc2e]", labelKey: "window.minimize" },
  { action: "maximize", className: "bg-[#28c840]", labelKey: "window.maximize" },
];

export default function TrafficLights() {
  const t = useT();
  return (
    <div className="flex shrink-0 items-center gap-[7px]">
      {DOTS.map((dot) => (
        <button
          key={dot.action}
          onClick={() => void runWindowAction(dot.action)}
          aria-label={t(dot.labelKey)}
          title={t(dot.labelKey)}
          className={`size-[11px] cursor-pointer rounded-full ${dot.className} shadow-[inset_0_0_0_0.5px_rgb(0_0_0/0.12)] transition-opacity hover:opacity-80`}
        />
      ))}
    </div>
  );
}
