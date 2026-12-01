import type { ReactNode } from "react";
import ChartPanel from "../components/panels/ChartPanel";
import CalendarPanel from "../components/panels/CalendarPanel";
import RecentsPanel from "../components/panels/RecentsPanel";
import type { PanelProps } from "./types";

export interface PanelVariant {
  id: string;
  label: string;
}

export interface PanelDef {
  id: string;
  title: string;
  /** paneles inline comparten una fila horizontal (chart + calendar) */
  inline?: boolean;
  /** variantes disponibles vía props.variant en layoutConfig */
  variants?: PanelVariant[];
  render: (props: PanelProps) => ReactNode;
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
  variants: [
    { id: "line", label: "Línea" },
    { id: "bars", label: "Barras" },
    { id: "dots", label: "Dots (heatmap)" },
  ],
  render: (props) => <ChartPanel variant={props.variant} />,
});
registerPanel({
  id: "calendar",
  title: "Calendario",
  inline: true,
  variants: [
    { id: "month", label: "Mes" },
    { id: "agenda", label: "Agenda" },
  ],
  render: (props) => <CalendarPanel variant={props.variant} />,
});
registerPanel({
  id: "recents",
  title: "Recientes",
  variants: [
    { id: "list", label: "Lista" },
    { id: "table", label: "Tabla" },
    { id: "dots", label: "Dots" },
  ],
  render: (props) => <RecentsPanel variant={props.variant} />,
});
