import { Star } from "lucide-react";
import { useT } from "../../i18n/useT";

interface Props {
  filled: boolean;
  onToggle: () => void;
  className?: string;
  /** Para usar dentro de otra fila/botón: evita propagación del click. */
  stopPropagation?: boolean;
}

/** Estrella de favorito. Usa span+role para poder vivir dentro de filas-clic. */
export default function FavoriteStar({
  filled,
  onToggle,
  className = "",
  stopPropagation = true,
}: Props) {
  const t = useT();
  return (
    <span
      role="button"
      tabIndex={0}
      aria-pressed={filled}
      title={filled ? t("detail.favoriteRemove") : t("detail.favoriteAdd")}
      onClick={(e) => {
        if (stopPropagation) e.stopPropagation();
        onToggle();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (stopPropagation) e.stopPropagation();
          onToggle();
        }
      }}
      className={`inline-flex shrink-0 cursor-pointer rounded p-0.5 transition-colors hover:bg-neutral-100 ${className}`}
    >
      <Star
        size={14}
        className={filled ? "fill-amber-400 text-amber-400" : "text-neutral-300"}
      />
    </span>
  );
}
