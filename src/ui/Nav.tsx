import { BarChart3, Columns3, List, Plus, Search, Settings, Trash2, Wallet } from "lucide-react";
import { useDrawerStore } from "../store/useDrawerStore";
import { useT } from "../i18n/useT";

export default function Nav() {
  const t = useT();
  const { view, openCreate, openSearch, openSettings, openList, openBoard, openStats, openPayments, openTrash, close } =
    useDrawerStore();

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
      label: t("nav.board"),
      index: 6,
      icon: Columns3,
      onClick: () => (view === "board" ? close() : openBoard()),
    },
    {
      label: t("nav.stats"),
      index: 7,
      icon: BarChart3,
      onClick: () => (view === "stats" ? close() : openStats()),
    },
    {
      label: t("nav.payments"),
      index: 8,
      icon: Wallet,
      onClick: () => (view === "payments" ? close() : openPayments()),
    },
    {
      label: t("nav.trash"),
      index: 9,
      icon: Trash2,
      onClick: () => (view === "trash" ? close() : openTrash()),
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
    </nav>
  );
}
