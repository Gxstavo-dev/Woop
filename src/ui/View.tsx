import { useEffect, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { useT } from "../i18n/useT";

interface ViewProps {
  title: string;
  onClose: () => void;
  actions?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
}

/**
 * Marco de las vistas de la app (lista, tablero, estadísticas…).
 * Viven dentro del layout principal, junto al sidebar; no son overlays.
 */
export default function View({
  title,
  onClose,
  actions,
  children,
  bodyClassName = "",
}: ViewProps) {
  const t = useT();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const el = e.target as HTMLElement;
      if (el.closest?.("[data-esc-keep]")) return;
      const tag = el.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <section className="flex h-full min-w-0 flex-1 flex-col bg-surface">
      <header
        data-tauri-drag-region
        className="flex h-11 shrink-0 items-center gap-2 px-3"
      >
        <button
          onClick={onClose}
          className="icon-btn"
          aria-label={t("common.back")}
        >
          <ArrowLeft size={14} strokeWidth={1.9} />
        </button>
        <h1 className="min-w-0 flex-1 truncate px-1 text-[12px] font-semibold">
          {title}
        </h1>
        {actions && (
          <div className="flex shrink-0 items-center gap-1">{actions}</div>
        )}
      </header>
      <div className={`min-h-0 flex-1 overflow-y-auto ${bodyClassName}`}>
        {children}
      </div>
    </section>
  );
}
