import { useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { createOpportunity } from "./db";
import { useT } from "./i18n/useT";

const inputCls =
  "w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-[13px] text-neutral-900 outline-none focus:border-neutral-400";

/** Ventana pequeña "Captura rápida": empresa, link y tipo → oferta en `saved`. */
export default function QuickCapture() {
  const t = useT();
  const [company, setCompany] = useState("");
  const [url, setUrl] = useState("");
  const [type, setType] = useState<"job" | "freelance">("job");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const win = getCurrentWindow();

  const save = async () => {
    const name = company.trim();
    if (!name || busy) return;
    setBusy(true);
    setError(false);
    try {
      await createOpportunity({
        type,
        company_name: name,
        source_url: url.trim() || null,
        status: "saved",
      });
      window.dispatchEvent(new CustomEvent("woop:data-changed"));
      await win.close();
    } catch {
      setError(true);
      setBusy(false);
    }
  };

  return (
    <div
      data-tauri-drag-region
      className="flex h-dvh flex-col bg-neutral-50 text-neutral-900"
    >
      <header
        data-tauri-drag-region
        className="flex h-9 shrink-0 cursor-grab items-center border-b border-neutral-200 bg-white px-3 active:cursor-grabbing"
      >
        <span className="text-[12px] font-semibold">woop</span>
        <span className="ml-2 text-[11px] text-neutral-400">
          {t("quickCapture.title")}
        </span>
      </header>
      <form
        className="flex flex-1 flex-col gap-2 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <input
          autoFocus
          className={inputCls}
          placeholder={t("quickCapture.company")}
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
        <input
          className={inputCls}
          placeholder={t("quickCapture.url")}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <div className="flex gap-1">
          {(["job", "freelance"] as const).map((tp) => (
            <button
              key={tp}
              type="button"
              onClick={() => setType(tp)}
              className={`flex-1 cursor-pointer rounded-lg border px-2 py-1.5 text-[12px] transition-colors ${
                type === tp
                  ? "border-neutral-900 bg-neutral-900 text-white"
                  : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-100"
              }`}
            >
              {t(`type.${tp === "job" ? "job" : "freelance"}`)}
            </button>
          ))}
        </div>
        {error && (
          <p className="text-[11px] text-red-500">{t("quickCapture.error")}</p>
        )}
        <div className="mt-auto flex justify-end gap-2">
          <button
            type="button"
            onClick={() => void win.close()}
            className="cursor-pointer rounded-lg px-3 py-1.5 text-[12px] text-neutral-500 hover:bg-neutral-100"
          >
            {t("common.cancel")}
          </button>
          <button
            type="submit"
            disabled={busy || !company.trim()}
            className="cursor-pointer rounded-lg bg-neutral-900 px-4 py-1.5 text-[12px] font-medium text-white transition-opacity hover:opacity-85 disabled:opacity-40"
          >
            {t("quickCapture.save")}
          </button>
        </div>
      </form>
    </div>
  );
}
