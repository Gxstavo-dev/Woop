import { useEffect } from "react";
import { Undo2, X } from "lucide-react";
import { useToastStore } from "../store/useToastStore";

/** Host global de notificaciones tipo toast (abajo a la derecha). */
export default function ToastHost() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);
  const undoLast = useToastStore((s) => s.undoLast);

  // Auto-dismiss + Ctrl+Z global mientras haya un toast con acción.
  useEffect(() => {
    if (!toasts.length) return;
    const timers = toasts
      .filter((t) => (t.durationMs ?? 8000) > 0)
      .map((t) =>
        setTimeout(() => dismiss(t.id), t.durationMs ?? 8000),
      );
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        if (undoLast()) e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("keydown", onKey);
    };
  }, [toasts, dismiss, undoLast]);

  if (!toasts.length) return null;
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-80 flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-3 text-[13px] text-neutral-800 shadow-lg dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200"
        >
          <span className="min-w-0 flex-1">{t.message}</span>
          {t.onAction && !t.actionUsed && (
            <button
              onClick={() => {
                void t.onAction?.();
                useToastStore.setState((s) => ({
                  toasts: s.toasts.map((x) =>
                    x.id === t.id ? { ...x, actionUsed: true } : x,
                  ),
                }));
              }}
              className="flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 py-1 font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950"
            >
              <Undo2 size={13} /> {t.actionLabel}
            </button>
          )}
          <button
            onClick={() => dismiss(t.id)}
            className="shrink-0 cursor-pointer rounded-md p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 dark:hover:bg-neutral-800"
            aria-label="×"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
