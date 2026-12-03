import { useEffect } from "react";
import { useDrawerStore } from "./useDrawerStore";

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
  const { view, openCreate, openSearch, openSettings, openBoard, close } =
    useDrawerStore();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = normalizeKey(e);
      const run =
        mod && !e.altKey && !e.shiftKey
          ? key === "k"
            ? () => (view === "search" ? close() : openSearch())
            : key === "n"
              ? () => (view === "create" ? close() : openCreate())
              : key === "b"
                ? () => (view === "board" ? close() : openBoard())
                : key === ","
                  ? () => (view === "settings" ? close() : openSettings())
                  : null
          : null;
      if (run) {
        e.preventDefault();
        run();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, openCreate, openSearch, openSettings, openBoard, close]);
}
