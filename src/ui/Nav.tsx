import { List, Plus, Search, Settings } from "lucide-react";
import { useDrawerStore } from "../store/useDrawerStore";

export default function Nav() {
  const { view, openCreate, openSearch, openSettings, openList, close } =
    useDrawerStore();

  const navList = [
    {
      label: "Nueva oferta",
      index: 2,
      icon: Plus,
      onClick: () => (view === "create" ? close() : openCreate()),
    },
    {
      label: "Buscar",
      index: 3,
      icon: Search,
      onClick: () => (view === "search" ? close() : openSearch()),
    },
    {
      label: "Todas",
      index: 5,
      icon: List,
      onClick: () => (view === "list" ? close() : openList()),
    },
    {
      label: "Opciones",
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
          <IconComponent size={14} color="black" />
          <span className="max-w-0 overflow-hidden whitespace-nowrap opacity-0 text-[12px] text-black transition-all duration-300 ease-out group-hover:max-w-28 group-hover:opacity-100 group-hover:ml-1.5">
            {label}
          </span>
        </button>
      ))}
    </nav>
  );
}
