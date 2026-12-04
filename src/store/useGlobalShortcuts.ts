import { useEffect } from "react";
import { useDrawerStore } from "./useDrawerStore";
import { useOpportunitiesStore } from "./useOpportunities";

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
  const { view, selectedOpportunityId, openCreate, openSearch, openSettings, openBoard, openStats, close } =
    useDrawerStore();
  const opportunities = useOpportunitiesStore((s) => s.opportunities);
  const update = useOpportunitiesStore((s) => s.update);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = normalizeKey(e);
      const toggleFavorite = () => {
        const opp = opportunities.find((o) => o.id === selectedOpportunityId);
        if (opp) void update({ id: opp.id, is_favorite: !opp.is_favorite });
      };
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
  }, [view, selectedOpportunityId, opportunities, update, openCreate, openSearch, openSettings, openBoard, openStats, close]);
}
