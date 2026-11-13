import { useEffect } from "react";
import { useDrawerStore } from "./useDrawerStore";

export function useGlobalShortcuts() {
  const { view, openCreate, openSearch, openSettings, close } =
    useDrawerStore();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === "k") {
        e.preventDefault();
        view === "search" ? close() : openSearch();
      } else if (key === "n") {
        e.preventDefault();
        view === "create" ? close() : openCreate();
      } else if (e.key === ",") {
        e.preventDefault();
        view === "settings" ? close() : openSettings();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, openCreate, openSearch, openSettings, close]);
}
