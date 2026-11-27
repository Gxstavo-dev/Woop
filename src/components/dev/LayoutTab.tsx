import { useMemo, useState } from "react";
import { json } from "@codemirror/lang-json";
import { useSettingsStore } from "../../store/useSettings";
import { usePlugins, enabledWidgets } from "../../plugins";
import {
  DEFAULT_LAYOUT,
  serializeLayoutConfig,
  tryParseLayoutConfig,
} from "../../layout/config";
import { useT } from "../../i18n/useT";
import CodeEditor from "./CodeEditor";

export default function LayoutTab() {
  const t = useT();
  const layoutConfig = useSettingsStore((s) => s.settings?.layoutConfig);
  const disabledPlugins = useSettingsStore((s) => s.settings?.disabledPlugins);
  const pluginEntries = usePlugins((s) => s.entries);
  const update = useSettingsStore((s) => s.update);
  const widgetIds = useMemo(
    () => enabledWidgets(pluginEntries, disabledPlugins).map((w) => w.id),
    [pluginEntries, disabledPlugins],
  );
  const [value, setValue] = useState(
    () => layoutConfig || serializeLayoutConfig(DEFAULT_LAYOUT),
  );
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const extensions = useMemo(() => [json()], []);

  const save = async () => {
    const parsed = tryParseLayoutConfig(value, widgetIds);
    if (!parsed) {
      setError(t("dev.layoutInvalid"));
      return;
    }
    setError(null);
    await update("layoutConfig", serializeLayoutConfig(parsed));
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const reset = async () => {
    const def = serializeLayoutConfig(DEFAULT_LAYOUT);
    setValue(def);
    setError(null);
    await update("layoutConfig", def);
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="flex items-center gap-2 text-[12px] text-neutral-500">
        <span>{t("dev.layoutHint")}</span>
        {error && <span className="text-red-600">{error}</span>}
        <div className="ml-auto flex gap-2">
          <button
            onClick={reset}
            className="cursor-pointer rounded-lg border border-neutral-200 px-3 py-1 text-[12px] text-neutral-600 hover:bg-neutral-100"
          >
            {t("dev.reset")}
          </button>
          <button
            onClick={save}
            className="cursor-pointer rounded-lg bg-neutral-900 px-3 py-1 text-[12px] text-white hover:bg-neutral-700"
          >
            {saved ? t("dev.saved") : t("dev.save")}
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1">
        <CodeEditor value={value} onChange={setValue} extensions={extensions} />
      </div>
    </div>
  );
}
