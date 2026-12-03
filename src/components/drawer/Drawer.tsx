import {
  useEffect,
  useId,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ArrowLeftToLine, X } from "lucide-react";
import { useT } from "../../i18n/useT";

type Variant = "center" | "bottom" | "top";

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  variant?: Variant;
  width?: number;
  topOffset?: number;
  title?: string;
  onBack?: () => void;
  className?: string;
  children?: ReactNode;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const ROUNDED: Record<Variant, string> = {
  center: "rounded-2xl",
  bottom: "rounded-t-2xl",
  top: "rounded-b-2xl",
};

const OPEN_CLASS: Record<Variant, string> = {
  center:
    "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-100",
  bottom: "bottom-0 left-1/2 -translate-x-1/2 translate-y-0 opacity-100",
  top: "left-1/2 top-0 -translate-x-1/2 translate-y-0 opacity-100",
};

const CLOSED_CLASS: Record<Variant, string> = {
  center:
    "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 mt-2 opacity-0 pointer-events-none",
  bottom:
    "bottom-0 left-1/2 -translate-x-1/2 translate-y-2 opacity-0 pointer-events-none",
  top: "left-1/2 top-0 -translate-x-1/2 -translate-y-2 opacity-0 pointer-events-none",
};

export default function Drawer({
  open,
  onClose,
  variant = "center",
  width = 480,
  topOffset,
  title,
  onBack,
  className = "",
  children,
}: DrawerProps) {
  const t = useT();
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Elementos internos (p. ej. tarjetas del kanban en modo mover)
        // pueden consumir Escape sin cerrar el drawer.
        if ((e.target as HTMLElement).closest?.("[data-esc-keep]")) return;
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const focusables = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE),
      ).filter((el) => el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey, true);
      previous?.focus?.();
    };
  }, [open, onClose]);

  const style: CSSProperties = {
    width: `min(${width}px, calc(100vw - 24px))`,
    maxWidth: "100vw",
    ...(variant === "top" && topOffset !== undefined
      ? { top: topOffset }
      : {}),
  };

  return (
    <>
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-white/60 backdrop-blur-md transition-opacity duration-200 motion-reduce:transition-none ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        style={style}
        className={`fixed z-50 flex max-h-[calc(100vh-32px)] flex-col bg-white shadow-drawer outline-none transition-all duration-200 ease-out motion-reduce:transition-none dark:shadow-[0_24px_60px_-12px_rgb(0_0_0/0.55)] ${ROUNDED[variant]} ${
          open ? OPEN_CLASS[variant] : CLOSED_CLASS[variant]
        } ${className}`}
      >
        <header className="flex h-12 shrink-0 items-center gap-1 border-b border-neutral-100 px-3">
          {onBack && (
            <button
              onClick={onBack}
              aria-label={t("common.back")}
              className="cursor-pointer rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
            >
              <ArrowLeftToLine size={16} />
            </button>
          )}
          {title ? (
            <h2 id={titleId} className="flex-1 truncate text-[13px] font-medium">
              {title}
            </h2>
          ) : (
            <div className="flex-1" />
          )}
          <button
            onClick={onClose}
            aria-label={t("common.close")}
            className="cursor-pointer rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
          >
            <X size={16} />
          </button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {children}
        </div>
      </aside>
    </>
  );
}
