import { Fragment, useMemo } from "react";
import "../layout/registry";
import { useLayoutPanels } from "../layout/config";
import type { PanelEntry } from "../layout/types";
import { getPanel } from "../layout/registry";
import {
  usePlugins,
  enabledWidgets,
  enabledShells,
  devModeEnabled,
} from "../plugins";
import { useSettingsStore } from "../store/useSettings";
import { useDevStore } from "../store/useDevStore";
import DevEditor from "./dev/DevEditor";
import WidgetHost from "../widgets/WidgetHost";

export default function Content() {
  const devMode = useDevStore((s) => s.devMode);
  const pluginEntries = usePlugins((s) => s.entries);
  const disabledPlugins = useSettingsStore((s) => s.settings?.disabledPlugins);
  const activeShell = useSettingsStore((s) => s.settings?.activeShell);
  const canDev = devModeEnabled(pluginEntries, disabledPlugins);

  // shell activo: reemplaza toda el área de contenido
  const shell = enabledShells(pluginEntries, disabledPlugins).find(
    (s) => s.id === activeShell,
  );
  if (!devMode && shell) {
    return (
      <section className="h-full flex-1 min-w-0 px-3 pb-20 pt-12 overflow-hidden">
        <WidgetHost pluginId={shell.id} html={shell.html} frameless />
      </section>
    );
  }
  if (devMode && canDev) return <DevEditor />;
  return <ContentPanels />;
}

function ContentPanels() {
  const pluginEntries = usePlugins((s) => s.entries);
  const disabledPlugins = useSettingsStore((s) => s.settings?.disabledPlugins);
  const widgets = useMemo(
    () => enabledWidgets(pluginEntries, disabledPlugins),
    [pluginEntries, disabledPlugins],
  );
  const widgetIds = useMemo(
    () => widgets.map((w) => `widget:${w.id}`),
    [widgets],
  );
  const panels = useLayoutPanels(widgetIds);
  const widgetById = useMemo(
    () => new Map(widgets.map((w) => [`widget:${w.id}`, w])),
    [widgets],
  );

  const renderPanel = (p: PanelEntry) => {
    const widget = widgetById.get(p.id);
    if (widget) {
      return (
        <div key={p.id} data-panel={p.id} className="min-h-40">
          <WidgetHost pluginId={widget.id} html={widget.html} />
        </div>
      );
    }
    const def = getPanel(p.id);
    if (!def) return null;
    return <Fragment key={p.id}>{def.render(p.props)}</Fragment>;
  };

  // agrupa paneles inline consecutivos en una fila horizontal
  const blocks: React.ReactNode[] = [];
  let row: PanelEntry[] = [];
  const flush = () => {
    if (row.length === 0) return;
    const key = row.map((r) => r.id).join("+");
    blocks.push(
      <div
        key={key}
        className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3"
      >
        {row.map(renderPanel)}
      </div>,
    );
    row = [];
  };
  for (const p of panels) {
    if (!p.visible) continue;
    const def = getPanel(p.id);
    const widget = widgetById.get(p.id);
    const isInline = def?.inline === true && !widget;
    if (isInline) {
      row.push(p);
    } else {
      flush();
      blocks.push(<Fragment key={p.id}>{renderPanel(p)}</Fragment>);
    }
  }
  flush();

  return (
    <section className="h-full flex-1 min-w-0 flex flex-col gap-2 px-3 pb-20 pt-12 overflow-hidden">
      {blocks}
    </section>
  );
}
