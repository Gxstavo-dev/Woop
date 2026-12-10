export type WindowOs = "macos" | "windows" | "linux" | "other";
export type WindowAction = "close" | "minimize" | "maximize";
export type WindowLabelKey = `window.${WindowAction}`;

export interface WindowControl {
  action: WindowAction;
  labelKey: WindowLabelKey;
  colorClass: string;
}

const CLOSE: WindowControl = {
  action: "close",
  labelKey: "window.close",
  colorClass: "bg-[#ff5f57]",
};
const MINIMIZE: WindowControl = {
  action: "minimize",
  labelKey: "window.minimize",
  colorClass: "bg-[#febc2e]",
};
const MAXIMIZE: WindowControl = {
  action: "maximize",
  labelKey: "window.maximize",
  colorClass: "bg-[#28c840]",
};

/** Detecta el SO del webview; en Tauri el UA incluye la plataforma real. */
export function detectOs(userAgent: string): WindowOs {
  const ua = userAgent.toLowerCase();
  if (ua.includes("mac")) return "macos";
  if (ua.includes("win")) return "windows";
  if (ua.includes("linux")) return "linux";
  return "other";
}

/** Orden nativo: macOS a la izquierda; Windows/Linux con cerrar al final. */
export function controlsForOs(os: WindowOs): WindowControl[] {
  return os === "macos"
    ? [CLOSE, MINIMIZE, MAXIMIZE]
    : [MINIMIZE, MAXIMIZE, CLOSE];
}
