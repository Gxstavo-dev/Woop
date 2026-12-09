import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { useT } from "../../i18n/useT";
import {
  ensureTag,
  getOpportunityTags,
  listTags,
  setOpportunityTags,
  type Tag,
  type TagWithCount,
} from "../../db";

interface Props {
  opportunityId: string;
  /** Se llama tras cualquier cambio para que el padre recargue la oferta. */
  onChanged: () => void;
}

/**
 * Editor de etiquetas: chips con color, autocompletado sobre las etiquetas
 * existentes y creación con Enter. Persiste vía opportunity_tags.
 */
export default function TagsEditor({ opportunityId, onChanged }: Props) {
  const t = useT();
  const [allTags, setAllTags] = useState<TagWithCount[]>([]);
  const [current, setCurrent] = useState<Tag[]>([]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const reload = async () => {
    const [tags, oppTags] = await Promise.all([
      listTags(),
      getOpportunityTags(opportunityId),
    ]);
    setAllTags(tags);
    setCurrent(oppTags);
  };

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opportunityId]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [open]);

  const currentIds = useMemo(() => new Set(current.map((tag) => tag.id)), [current]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allTags.filter(
      (t) =>
        !currentIds.has(t.id) &&
        (!q || t.name.toLowerCase().includes(q)),
    );
  }, [allTags, currentIds, query]);

  const exactExists = useMemo(
    () =>
      allTags.some(
        (t) => t.name.toLowerCase() === query.trim().toLowerCase(),
      ),
    [allTags, query],
  );

  const persist = async (ids: string[]) => {
    await setOpportunityTags(opportunityId, ids);
    await reload();
    onChanged();
  };

  const toggle = async (tag: Tag) => {
    const ids = currentIds.has(tag.id)
      ? current.filter((t) => t.id !== tag.id).map((t) => t.id)
      : [...currentIds, tag.id];
    await persist(ids);
  };

  const createAndAdd = async () => {
    const name = query.trim();
    if (!name) return;
    const id = await ensureTag(name);
    setQuery("");
    await persist([...currentIds, id]);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      void createAndAdd();
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div ref={wrapRef} className="relative">
      <div className="flex flex-wrap items-center gap-1.5">
        {current.map((tag) => (
          <span
            key={tag.id}
            className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 py-0.5 pl-2 pr-1 text-[12px] text-neutral-700"
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: tag.color ?? "#a3a3a3" }}
            />
            {tag.name}
            <button
              onClick={() => void toggle(tag)}
              aria-label={t("detail.tagRemove", { name: tag.name })}
              className="cursor-pointer rounded-full p-0.5 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-700"
            >
              <X size={11} />
            </button>
          </span>
        ))}
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={t("detail.tagPlaceholder")}
          className="h-6 w-24 bg-transparent text-[12px] outline-none placeholder:text-neutral-400"
        />
      </div>
      {open && (suggestions.length > 0 || (query.trim() && !exactExists)) && (
        <ul className="absolute left-0 top-full z-50 mt-1 max-h-48 min-w-44 overflow-auto rounded-xl border border-neutral-200 bg-white py-1 shadow-lg">
          {suggestions.map((tag) => (
            <li key={tag.id}>
              <button
                onClick={() => void toggle(tag)}
                className="flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-[13px] text-neutral-700 hover:bg-neutral-100"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: tag.color ?? "#a3a3a3" }}
                />
                <span className="flex-1 truncate">{tag.name}</span>
                {tag.count > 0 && (
                  <span className="text-[11px] text-neutral-400">{tag.count}</span>
                )}
              </button>
            </li>
          ))}
          {query.trim() && !exactExists && (
            <li>
              <button
                onClick={() => void createAndAdd()}
                className="flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-[13px] text-blue-600 hover:bg-neutral-100"
              >
                <Plus size={13} />
                <span className="flex-1 truncate">
                  {t("detail.tagCreate", { name: query.trim() })}
                </span>
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
