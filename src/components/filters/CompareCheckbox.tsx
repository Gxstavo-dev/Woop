import { useCompareStore } from "../../store/useCompareStore";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useT } from "../../i18n/useT";

/** Casilla de selección para el comparador (máx. 4). */
export default function CompareCheckbox({ id }: { id: string }) {
  const t = useT();
  const selected = useCompareStore((s) => s.selectedIds.includes(id));
  const full = useCompareStore((s) => s.selectedIds.length >= 4);
  const toggle = useCompareStore((s) => s.toggle);
  return (
    <input
      type="checkbox"
      checked={selected}
      disabled={!selected && full}
      onClick={(e) => e.stopPropagation()}
      onChange={() => toggle(id)}
      title={t("compare.select")}
      className="h-3.5 w-3.5 shrink-0 cursor-pointer accent-neutral-900 disabled:opacity-30"
    />
  );
}

/** Botón "Comparar" visible cuando hay 2–4 seleccionadas. */
export function CompareButton() {
  const t = useT();
  const count = useCompareStore((s) => s.selectedIds.length);
  const openCompare = useDrawerStore((s) => s.openCompare);
  if (count < 2) return null;
  return (
    <button
      onClick={openCompare}
      className="cursor-pointer rounded-full bg-neutral-900 px-3 py-1 text-[12px] text-white hover:bg-neutral-700"
    >
      {t("compare.open", { count })}
    </button>
  );
}
