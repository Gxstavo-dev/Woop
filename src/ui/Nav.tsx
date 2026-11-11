import { Home, Plus, Search, Settings } from "lucide-react";

export default function Nav() {
  const navList = [
    { label: "Inicio", index: 1, icon: Home },
    { label: "Nueva oferta", index: 2, icon: Plus },
    { label: "Buscar", index: 3, icon: Search },
    { label: "Opciones", index: 4, icon: Settings },
  ];

  return (
    <nav className="fixed bottom-5 left-1/2 -translate-x-1/2 flex items-center justify-center gap-3 px-2 py-1 rounded-[23px] border border-neutral-300 bg-white">
      {navList.map(({ label, index, icon: IconComponent }) => (
        <button
          key={index}
          className="group flex items-center gap-1 p-2 rounded-2xl cursor-pointer hover:bg-neutral-200"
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
