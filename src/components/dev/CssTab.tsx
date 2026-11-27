import { useEffect, useMemo, useState } from "react";
import { css } from "@codemirror/lang-css";
import { useSettingsStore } from "../../store/useSettings";
import { useDevStore } from "../../store/useDevStore";
import { useT } from "../../i18n/useT";
import CodeEditor from "./CodeEditor";

export default function CssTab() {
  const t = useT();
  const userCss = useSettingsStore((s) => s.settings?.userCss) ?? "";
  const update = useSettingsStore((s) => s.update);
  const setCssDraft = useDevStore((s) => s.setCssDraft);
  const [value, setValue] = useState(userCss);
  const [saved, setSaved] = useState(false);

  const extensions = useMemo(() => [css()], []);

  useEffect(() => {
    setCssDraft(value);
    return () => setCssDraft(null);
  }, [value, setCssDraft]);

  const save = async () => {
    await update("userCss", value);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const reset = async () => {
    setValue("");
    await update("userCss", "");
    setCssDraft(null);
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="flex items-center gap-2 text-[12px] text-neutral-500">
        <span>{t("dev.cssHint")}</span>
        <div className="ml-auto flex gap-2">
          <button
            onClick={reset}
            disabled={!value && !userCss}
            className="cursor-pointer rounded-lg border border-neutral-200 px-3 py-1 text-[12px] text-neutral-600 hover:bg-neutral-100 disabled:opacity-40"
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
