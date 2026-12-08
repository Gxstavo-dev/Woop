import { Copy } from "lucide-react";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import { useT } from "../../i18n/useT";

/** Botón "Duplicar" compacto: copia la oferta y abre el detalle de la copia. */
export default function DuplicateButton({ id }: { id: string }) {
  const t = useT();
  const duplicate = useOpportunitiesStore((s) => s.duplicate);
  const openDetail = useDrawerStore((s) => s.openDetail);
  return (
    <button
      title={t("detail.duplicate")}
      aria-label={t("detail.duplicate")}
      onClick={(e) => {
        e.stopPropagation();
        void duplicate(id, t("detail.copySuffix")).then(openDetail);
      }}
      className="shrink-0 cursor-pointer rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
    >
      <Copy size={14} />
    </button>
  );
}
