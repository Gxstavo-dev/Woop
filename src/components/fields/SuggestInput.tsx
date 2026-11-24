import { useEffect, useRef, useState } from "react";

interface SuggestInputProps {
  value: string;
  onChange: (value: string) => void;
  /** sugerencias ya filtradas por el padre */
  options: string[];
  /** se llama al elegir una sugerencia del desplegable */
  onPick: (option: string) => void;
  /** Enter sin sugerencia resaltada: confirma el texto escrito */
  onSubmit: () => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
}

/**
 * Input de texto con desplegable de sugerencias estilizado.
 * Reemplaza a <datalist>, cuyo popup nativo no admite CSS.
 */
export default function SuggestInput({
  value,
  onChange,
  options,
  onPick,
  onSubmit,
  placeholder,
  className = "",
  inputClassName = "",
}: SuggestInputProps) {
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  const open = focused && options.length > 0;

  useEffect(() => {
    setActive(-1);
  }, [value, options]);

  const pick = (option: string) => {
    onPick(option);
    inputRef.current?.focus();
  };

  return (
    <span className={`relative inline-block ${className}`}>
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && open) {
            e.preventDefault();
            setActive((i) => (i + 1) % options.length);
          } else if (e.key === "ArrowUp" && open) {
            e.preventDefault();
            setActive((i) => (i - 1 + options.length) % options.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (open && active >= 0) pick(options[active]);
            else onSubmit();
          } else if (e.key === "Escape") {
            setFocused(false);
          }
        }}
        placeholder={placeholder}
        role="combobox"
        aria-expanded={open}
        aria-controls="suggest-listbox"
        className={inputClassName}
      />
      {open && (
        <ul
          id="suggest-listbox"
          role="listbox"
          className="absolute left-0 top-full z-50 mt-1 max-h-56 w-64 overflow-auto rounded-xl border border-neutral-200 bg-white py-1 shadow-lg"
        >
          {options.map((opt, i) => (
            <li key={opt} role="option" aria-selected={i === active}>
              <button
                type="button"
                // mousedown antes que blur para no cerrar el desplegable
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(opt);
                }}
                onMouseEnter={() => setActive(i)}
                className={`flex w-full cursor-pointer px-3 py-1.5 text-left text-[13px] ${
                  i === active
                    ? "bg-neutral-100 text-neutral-900"
                    : "text-neutral-700"
                }`}
              >
                {opt}
              </button>
            </li>
          ))}
        </ul>
      )}
    </span>
  );
}
