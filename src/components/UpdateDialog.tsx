import { useT } from "../i18n/useT";
import { useUpdateStore } from "../lib/updater";

/** Diálogo modal "Hay una versión nueva" → instalar y reiniciar. */
export default function UpdateDialog() {
  const t = useT();
  const available = useUpdateStore((s) => s.available);
  const installing = useUpdateStore((s) => s.installing);
  const installAndRelaunch = useUpdateStore((s) => s.installAndRelaunch);
  const dismiss = useUpdateStore((s) => s.dismiss);

  if (!available) return null;
  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40">
      <div className="w-[420px] rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl dark:border-neutral-700 dark:bg-neutral-900">
        <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-neutral-100">
          {t("update.available", { version: available.version })}
        </h2>
        {available.body && (
          <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap text-[13px] leading-relaxed text-neutral-600 dark:text-neutral-300">
            {available.body}
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={dismiss}
            disabled={installing}
            className="cursor-pointer rounded-lg px-3 py-1.5 text-[13px] text-neutral-600 hover:bg-neutral-100 disabled:opacity-40 dark:text-neutral-300 dark:hover:bg-neutral-800"
          >
            {t("update.later")}
          </button>
          <button
            onClick={() => void installAndRelaunch()}
            disabled={installing}
            className="cursor-pointer rounded-lg bg-neutral-900 px-4 py-1.5 text-[13px] font-medium text-white hover:bg-neutral-700 disabled:opacity-50 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-300"
          >
            {installing ? t("update.installing") : t("update.install")}
          </button>
        </div>
      </div>
    </div>
  );
}
