import { ChevronDown } from "lucide-react";

interface StyledSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  /** clases del wrapper (ancho/posicion); el select las hereda con w-full */
  className?: string;
  ariaLabel?: string;
}

/** Select consistente: sin flecha nativa, chevron propio, foco visible. */
export default function StyledSelect({
  value,
  onChange,
  options,
  className = "",
  ariaLabel,
}: StyledSelectProps) {
  return (
    <span className={`relative inline-flex ${className}`}>
      <select
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.value)}
        className="h-8 w-full cursor-pointer appearance-none rounded-lg border border-neutral-200 bg-white pl-3 pr-8 text-[13px] text-neutral-900 outline-none transition-colors hover:border-neutral-300 focus:border-neutral-400"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={13}
        className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400"
      />
    </span>
  );
}
