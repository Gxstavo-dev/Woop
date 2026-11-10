import { Plus, Search } from "lucide-react";
import logo from "../assets/logo.svg";
import { useDrawner } from "../store/Drawner";

export default function AsidePanel() {
  const toggleDrawner = useDrawner((set) => set.toggle);
  const setLabel = useDrawner((set) => set.setLabel);

  const OfertaDrawner = () => {
    setLabel("Oferta");
    toggleDrawner(true);
  };
  const BusquedaDrawner = () => {
    setLabel("Busqueda");
    toggleDrawner(true);
  };

  return (
    <aside className="w-70 n-full p-2 flex flex-col gap-2">
      <section className="w-full h-7 flex items-center gap-2 ">
        <img src={logo} width={15} height={15} />
        <h1 className="font-semibold">Woop</h1>
      </section>
      <section className="w-full flex-1 flex flex-col gap-2">
        <p className="text-neutral-700 text-[12px]">Acciones rapidas</p>
        <div className="w-full p-2 flex flex-col gap-2">
          <button
            onClick={() => OfertaDrawner()}
            className="px-4 py-2 flex items-center gap-2 text-white text-[14px]"
          >
            <Plus size={13} color="white" />
            Nueva oferta
          </button>
          <button
            onClick={() => BusquedaDrawner()}
            className="px-4 py-2 flex items-center gap-2 text-white text-[14px]"
          >
            <Search size={13} color="white" />
            Busqueda
          </button>
        </div>
      </section>
    </aside>
  );
}
