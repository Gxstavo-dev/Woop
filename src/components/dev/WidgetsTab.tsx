import { useMemo } from "react";
import { usePlugins, enabledWidgets, parseDisabled } from "../../plugins";
import { useSettingsStore } from "../../store/useSettings";
import { useT } from "../../i18n/useT";

export default function WidgetsTab() {
  const t = useT();
  const entries = usePlugins((s) => s.entries);
  const update = useSettingsStore((s) => s.update);
  const disabledCsv = useSettingsStore((s) => s.settings?.disabledPlugins);

  const widgets = useMemo(() => enabledWidgets(entries, disabledCsv), [entries, disabledCsv]);
  const disabled = useMemo(() => parseDisabled(disabledCsv), [disabledCsv]);
  const all = entries.filter((e) => e.kind === "widget");

  const toggle = async (id: string, on: boolean) => {
    const next = new Set(disabled);
    if (on) next.delete(id);
    else next.add(id);
    await update("disabledPlugins", [...next].join(","));
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 overflow-auto">
      <p className="text-[12px] text-neutral-500">{t("dev.widgetsHint")}</p>
      {all.length === 0 && (
        <p className="text-[13px] text-neutral-400">{t("dev.widgetsEmpty")}</p>
      )}
      {all.map((w) => {
        const on = widgets.some((x) => x.id === w.id);
        return (
          <div
            key={w.id}
            className="flex items-center gap-3 rounded-lg border border-neutral-200 px-3 py-2"
          >
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium text-neutral-900">
                {w.name}
              </div>
              <div className="truncate text-[11px] text-neutral-400">
                {w.id} · {t("plugin.type.widget")}
              </div>
            </div>
            <button
              onClick={() => toggle(w.id, !on)}
              className={`relative h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${
                on ? "bg-neutral-900" : "bg-neutral-300"
              }`}
              aria-pressed={on}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                  on ? "left-[18px]" : "left-0.5"
                }`}
              />
            </button>
          </div>
        );
      })}
      {all.length > 0 && (
        <pre className="mt-2 overflow-auto rounded-lg bg-neutral-900 p-3 text-[11px] leading-relaxed text-neutral-200">
{`// widget.html corre en iframe sandbox (sin acceso a la app).
// Recibe datos y responde con postMessage:
//
window.addEventListener("message", (e) => {
  if (e.data?.type === "woop:data") {
    const { opportunities, events, counts } = e.data.data;
    // renderiza tu UI aquí
  }
});
// pedir datos de nuevo:  parent.postMessage({type:"woop:refresh"}, "*")
// abrir una oferta:       parent.postMessage({type:"woop:open-opportunity", id}, "*")`}
        </pre>
      )}
    </div>
  );
}
