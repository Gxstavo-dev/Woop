import { Star } from "lucide-react";
import DropdownSelect from "../fields/DropdownSelect";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import { useT } from "../../i18n/useT";

interface Props {
  tagId: string;
  favoritesOnly: boolean;
  onTagChange: (tagId: string) => void;
  onFavoritesChange: (v: boolean) => void;
}

/** Filtros compartidos de lista y kanban: "solo favoritas" + etiqueta. */
export default function OpportunityFilters({
  tagId,
  favoritesOnly,
  onTagChange,
  onFavoritesChange,
}: Props) {
  const t = useT();
  const tags = useOpportunitiesStore((s) => s.tags);

  const tagOptions = [
    { value: "", label: t("filters.allTags") },
    ...tags.map((tag) => ({
      value: tag.id,
      label: `${tag.name} (${tag.count})`,
      dotColor: tag.color ?? undefined,
    })),
  ];

  return (
    <>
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
      {tags.length > 0 && (
        <DropdownSelect
          value={tagId}
          onChange={onTagChange}
          ariaLabel={t("filters.byTag")}
          className="w-36"
          buttonClassName="!h-7 !text-[12px]"
          options={tagOptions}
        />
      )}
    </>
  );
}
