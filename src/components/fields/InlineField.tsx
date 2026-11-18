import { useRef } from "react";
import { Pencil, type LucideIcon } from "lucide-react";
import { useT } from "../../i18n/useT";

interface InlineFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  icon?: LucideIcon;
  type?: string;
  disabled?: boolean;
  className?: string;
  inputClassName?: string;
  onEnter?: () => void;
  onBlur?: () => void;
}

export default function InlineField({
  value,
  onChange,
  placeholder,
  icon: Icon,
  type = "text",
  disabled = false,
  className = "",
  inputClassName = "text-sm",
  onEnter,
  onBlur,
}: InlineFieldProps) {
  const t = useT();
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <label
      className={`flex items-center gap-2 border-b border-transparent pb-1.5 transition-colors focus-within:border-neutral-300 ${className}`}
    >
      {Icon && <Icon size={14} className="shrink-0 text-neutral-400" />}
      <input
        ref={inputRef}
        type={type}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && onEnter?.()}
        onBlur={onBlur}
        className={`w-full bg-transparent outline-none placeholder:text-neutral-400 disabled:opacity-60 ${inputClassName}`}
      />
      <button
        type="button"
        tabIndex={-1}
        onClick={() => inputRef.current?.focus()}
        aria-label={t("common.edit")}
        className="shrink-0 cursor-pointer text-neutral-400 hover:text-neutral-600"
      >
        <Pencil size={12} />
      </button>
    </label>
  );
}
