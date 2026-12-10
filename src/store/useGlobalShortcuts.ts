import { useEffect } from "react";
import { useDrawerStore } from "./useDrawerStore";
import { useOpportunitiesStore } from "./useOpportunities";
import { translate } from "../i18n/useT";

const KEY_ALIASES: Record<string, string> = {
  space: " ",
  esc: "escape",
  return: "enter",
  del: "delete",
  ins: "insert",
  pgup: "pageup",
  pgdn: "pagedown",
};

function normalizeKey(e: KeyboardEvent): string {
  const k = e.key.toLowerCase();
  return KEY_ALIASES[k] ?? k;
}

export function useGlobalShortcuts() {
  const { view, selectedOpportunityId, openCreate, openSearch, openSettings, openBoard, openStats, openDetail, close } =
    useDrawerStore();
  const opportunities = useOpportunitiesStore((s) => s.opportunities);
  const update = useOpportunitiesStore((s) => s.update);
  const duplicate = useOpportunitiesStore((s) => s.duplicate);

  useEffect(() => {
    const toggleFullscreen = async () => {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      const win = getCurrentWindow();
      await win.setFullscreen(!(await win.isFullscreen()));
    };
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = normalizeKey(e);
      if (key === "f11") {
        e.preventDefault();
        void toggleFullscreen().catch(console.error);
        return;
      }
      const toggleFavorite = () => {
        const opp = opportunities.find((o) => o.id === selectedOpportunityId);
        if (opp) void update({ id: opp.id, is_favorite: !opp.is_favorite });
      };
      const duplicateSelected = () => {
        const opp = opportunities.find((o) => o.id === selectedOpportunityId);
        if (!opp) return;
        void duplicate(opp.id, translate("detail.copySuffix")).then((newId) =>
          openDetail(newId),
        );
      };
      if (mod && e.shiftKey && key === "d" && view === "detail") {
        e.preventDefault();
        duplicateSelected();
        return;
      }
      const run =
        mod && !e.altKey && !e.shiftKey
          ? key === "k"
            ? () => (view === "search" ? close() : openSearch())
            : key === "n"
              ? () => (view === "create" ? close() : openCreate())
              : key === "b"
                ? () => (view === "board" ? close() : openBoard())
                : key === "i"
                  ? () => (view === "stats" ? close() : openStats())
                  : key === ","
                  ? () => (view === "settings" ? close() : openSettings())
                  : key === "d" && view === "detail"
                    ? toggleFavorite
                    : null
          : null;
      if (run) {
        e.preventDefault();
        run();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, selectedOpportunityId, opportunities, update, duplicate, openCreate, openSearch, openSettings, openBoard, openStats, openDetail, close]);
}
