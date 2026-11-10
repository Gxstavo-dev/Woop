import { ArrowRightToLine, Briefcase, Search } from "lucide-react";

function Ejemplos() {
  return (
    <div className="w-full py-4 flex items-center justify-between p-2">
      <section className="h-full flex-1 flex gap-2 items-center">
        <Briefcase size={13} color="white" />
        <p className="text-white text-[12px]">
          Carrera 45 #26-85, Barrio La Candelaria, Medellín, Antioquia
        </p>
      </section>
      <section className="w-25 h-full flex  items-center justify-between">
        <span className="text-[13px] text-green-500">Pendiente</span>
        <ArrowRightToLine
          size={13}
          color="white"
          className="cursor-pointer select-none outline-none"
        />
      </section>
    </div>
  );
}

export default function SearchPalette() {
  return (
    <section className="w-full h-full flex flex-col">
      <div className="w-full h-10 border-b border-b-neutral-600 flex gap-2 items-center pl-2 sticky top-0 bg-[#121212] ">
        <Search size={13} color="white" />
        <input
          placeholder="Buscar"
          className="w-full h-full p-2 cursor-pointer outline-none text-white"
        />
      </div>
    </section>
  );
}
