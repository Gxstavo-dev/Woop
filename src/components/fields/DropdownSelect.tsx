import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface DropdownOption {
  value: string;
  label: string;
  /** clases extra del texto (ej. colores de estado) */
  className?: string;
  /** dot de color a la izquierda (ej. indicador de estado) */
  dotClassName?: string;
  /** color hex del dot (alternativa a dotClassName, p.ej. etiquetas) */
  dotColor?: string;
}

interface DropdownSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: DropdownOption[];
  /** clases del wrapper (ancho/posición) */
  className?: string;
  buttonClassName?: string;
  ariaLabel?: string;
}

/**
 * Select estilizado: botón + desplegable propio (el popup nativo de
 * <select>/<option> no admite CSS en WebKitGTK).
 */
export default function DropdownSelect({
  value,
  onChange,
  options,
  className = "",
  buttonClassName = "",
  ariaLabel,
}: DropdownSelectProps) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrapRef = useRef<HTMLSpanElement>(null);

  const selected = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [open, options, value]);

  const choose = (opt: DropdownOption) => {
    onChange(opt.value);
    setOpen(false);
  };

  return (
    <span ref={wrapRef} className={`relative inline-flex ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen(true);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        className={`flex h-8 w-full cursor-pointer items-center gap-1.5 rounded-lg border border-neutral-200 bg-white pl-3 pr-8 text-left text-[13px] outline-none transition-colors hover:border-neutral-300 focus:border-neutral-400 ${buttonClassName}`}
      >
        {(selected?.dotClassName || selected?.dotColor) && (
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${selected.dotClassName ?? ""}`}
            style={selected.dotColor ? { backgroundColor: selected.dotColor } : undefined}
          />
        )}
        <span className={`truncate ${selected?.className ?? "text-neutral-900"}`}>
          {selected?.label ?? ""}
        </span>
        <ChevronDown
          size={13}
          className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <ul
          role="listbox"
          className="absolute left-0 top-full z-50 mt-1 max-h-56 min-w-full overflow-auto rounded-xl border border-neutral-200 bg-white py-1 shadow-lg"
        >
          {options.map((opt, i) => (
            <li key={opt.value} role="option" aria-selected={opt.value === value}>
              <button
                type="button"
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(opt)}
                className={`flex w-full cursor-pointer items-center gap-1.5 px-3 py-1.5 text-left text-[13px] ${
                  i === active ? "bg-neutral-100" : ""
                }`}
              >
                {(opt.dotClassName || opt.dotColor) && (
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${opt.dotClassName ?? ""}`}
                    style={opt.dotColor ? { backgroundColor: opt.dotColor } : undefined}
                  />
                )}
                <span
                  className={`flex-1 truncate ${opt.className ?? "text-neutral-700"}`}
                >
                  {opt.label}
                </span>
                {opt.value === value && (
                  <Check size={12} className="shrink-0 text-neutral-500" />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}
