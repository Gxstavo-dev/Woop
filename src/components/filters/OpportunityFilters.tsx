import { Star } from "lucide-react";
import { useT } from "../../i18n/useT";

interface Props {
  favoritesOnly: boolean;
  onFavoritesChange: (v: boolean) => void;
}

/** Filtro compartido de lista y kanban: solo favoritas. */
export default function OpportunityFilters({
  favoritesOnly,
  onFavoritesChange,
}: Props) {
  const t = useT();

  return (
    <button
      onClick={() => onFavoritesChange(!favoritesOnly)}
      aria-pressed={favoritesOnly}
      title={t("filters.favoritesOnly")}
      className={`flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[12px] transition-colors ${
        favoritesOnly
          ? "bg-amber-100 text-amber-700"
          : "text-neutral-500 hover:bg-neutral-100"
      }`}
    >
      <Star
        size={11}
        className={favoritesOnly ? "fill-amber-500 text-amber-500" : ""}
      />
      {t("filters.favoritesOnly")}
    </button>
  );
}
