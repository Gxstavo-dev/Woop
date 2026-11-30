import { Code2, List, Plus, Search, Settings } from "lucide-react";
import { useDrawerStore } from "../store/useDrawerStore";
import { useDevStore } from "../store/useDevStore";
import { usePlugins, devModeEnabled } from "../plugins";
import { useSettingsStore } from "../store/useSettings";
import { useT } from "../i18n/useT";

export default function Nav() {
  const t = useT();
  const { view, openCreate, openSearch, openSettings, openList, close } =
    useDrawerStore();
  const devMode = useDevStore((s) => s.devMode);
  const toggleDev = useDevStore((s) => s.toggle);
  const pluginEntries = usePlugins((s) => s.entries);
  const disabledPlugins = useSettingsStore((s) => s.settings?.disabledPlugins);
  const canDev = devModeEnabled(pluginEntries, disabledPlugins);

  const navList = [
    {
      label: t("nav.newOffer"),
      index: 2,
      icon: Plus,
      onClick: () => (view === "create" ? close() : openCreate()),
    },
    {
      label: t("nav.search"),
      index: 3,
      icon: Search,
      onClick: () => (view === "search" ? close() : openSearch()),
    },
    {
      label: t("nav.all"),
      index: 5,
      icon: List,
      onClick: () => (view === "list" ? close() : openList()),
    },
    {
      label: t("nav.settings"),
      index: 4,
      icon: Settings,
      onClick: () => (view === "settings" ? close() : openSettings()),
    },
  ];

  return (
    <nav className="fixed bottom-5 left-1/2 -translate-x-1/2 flex items-center justify-center gap-3 px-2 py-1 rounded-[23px] border border-neutral-300 bg-white">
      {navList.map(({ label, index, icon: IconComponent, onClick }) => (
        <button
          key={index}
          onClick={onClick}
          className="group flex items-center gap-1 p-2 rounded-2xl cursor-pointer hover:bg-neutral-100"
        >
          <IconComponent size={14}  />
          <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 text-[12px] text-black transition-all duration-300 ease-out group-hover:max-w-28 group-hover:opacity-100 group-hover:ml-1.5">
            {label}
          </span>
        </button>
      ))}
      {canDev && (
      <button
        onClick={toggleDev}
        title={t("nav.dev")}
        aria-pressed={devMode}
        className={`group flex items-center gap-1 p-2 rounded-2xl cursor-pointer ${
          devMode ? "bg-neutral-900 text-white" : "hover:bg-neutral-100"
        }`}
      >
        <Code2 size={14} />
        <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 text-[12px] transition-all duration-300 ease-out group-hover:max-w-28 group-hover:opacity-100 group-hover:ml-1.5">
          {t("nav.dev")}
        </span>
      </button>
      )}
    </nav>
  );
}
