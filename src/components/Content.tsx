import { PanelRightOpen } from "lucide-react";
import OpportunitiesListDrawer from "./drawers/OpportunitiesListDrawer";
import KanbanDrawer from "./drawers/KanbanDrawer";
import StatsDrawer from "./drawers/StatsDrawer";
import PaymentsDrawer from "./drawers/PaymentsDrawer";
import PluginStoreDrawer from "./drawers/PluginStoreDrawer";
import CompareDrawer from "./drawers/CompareDrawer";
import CreateOfferDrawer from "./drawers/CreateOfferDrawer";
import OpportunityDetailDrawer from "./drawers/OpportunityDetailDrawer";
import { useDrawerStore } from "../store/useDrawerStore";
import { useT } from "../i18n/useT";

interface ContentProps {
  asideOpen: boolean;
  onToggleAside: () => void;
}

function Dashboard({ asideOpen, onToggleAside }: ContentProps) {
  const t = useT();

  return (
    <section className="flex h-full min-w-0 flex-1 flex-col">
      <header
        data-tauri-drag-region
        className="flex h-11 shrink-0 items-center gap-2 px-3"
      >
        <span data-tauri-drag-region className="flex-1" />
        {!asideOpen && (
          <button
            onClick={onToggleAside}
            className="icon-btn"
            aria-label={t("right.showPanel")}
            title={t("right.showPanel")}
          >
            <PanelRightOpen size={13} strokeWidth={1.9} />
          </button>
        )}
      </header>

      <div className="min-h-0 flex-1" data-tauri-drag-region />
    </section>
  );
}

/**
 * Área central de tres paneles. El dashboard queda montado debajo de los
 * drawers (búsqueda/opciones/papelera) para no perder su estado; el resto de
 * las vistas reemplazan el lienzo central.
 */
export default function Content(props: ContentProps) {
  const view = useDrawerStore((s) => s.view);

  const page = (() => {
    switch (view) {
      case "list":
        return <OpportunitiesListDrawer />;
      case "board":
        return <KanbanDrawer />;
      case "stats":
        return <StatsDrawer />;
      case "payments":
        return <PaymentsDrawer />;
      case "store":
        return <PluginStoreDrawer />;
      case "compare":
        return <CompareDrawer />;
      case "create":
        return <CreateOfferDrawer />;
      case "detail":
        return <OpportunityDetailDrawer />;
      default:
        return null;
    }
  })();

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1">
      <div
        className={`flex min-h-0 min-w-0 flex-1 flex-col ${page ? "hidden" : ""}`}
      >
        <Dashboard {...props} />
      </div>
      {page && (
        <div
          key={view}
          className="flex min-h-0 min-w-0 flex-1 flex-col"
        >
          {page}
        </div>
      )}
    </div>
  );
}
