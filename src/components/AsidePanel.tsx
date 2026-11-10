import { Plus, Search } from "lucide-react";
import logo from "../assets/logo.svg";

export default function AsidePanel() {
  return (
    <aside className="w-70 n-full p-2 flex flex-col gap-2">
      <section className="w-full h-7 flex items-center gap-2 ">
        <img src={logo} width={15} height={15} />
        <h1 className="font-semibold">Woop</h1>
      </section>
      <section className="w-full flex-1 flex flex-col gap-2">
        <p className="text-neutral-700 text-[12px]">Acciones rapidas</p>
        <div className="w-full p-2 flex flex-col gap-2">
          <button className="px-4 py-2 flex items-center gap-2 text-white text-[14px]">
            <Plus size={13} color="white" />
            Nueva oferta
          </button>
          <button className="px-4 py-2 flex items-center gap-2 text-white text-[14px]">
            <Search size={13} color="white" />
            Busqueda
          </button>
        </div>
      </section>
    </aside>
  );
}
