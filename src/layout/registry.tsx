import type { ReactNode } from "react";
import ChartPanel from "../components/panels/ChartPanel";
import CalendarPanel from "../components/panels/CalendarPanel";
import RecentsPanel from "../components/panels/RecentsPanel";

export interface PanelDef {
  id: string;
  title: string;
  /** paneles inline comparten una fila horizontal (chart + calendar) */
  inline?: boolean;
  render: () => ReactNode;
}

const panels = new Map<string, PanelDef>();

export function registerPanel(def: PanelDef) {
  panels.set(def.id, def);
}

export function getPanel(id: string): PanelDef | undefined {
  return panels.get(id);
}

export function registeredPanelIds(): string[] {
  return [...panels.keys()];
}

registerPanel({
  id: "chart",
  title: "Gráfica",
  inline: true,
  render: () => <ChartPanel />,
});
registerPanel({
  id: "calendar",
  title: "Calendario",
  inline: true,
  render: () => <CalendarPanel />,
});
registerPanel({
  id: "recents",
  title: "Recientes",
  render: () => <RecentsPanel />,
});
