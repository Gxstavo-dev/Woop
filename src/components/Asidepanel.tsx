import { Plus, Search } from "lucide-react";

export default function AsidePanel() {
  return (
    <aside className="w-60 h-full flex flex-col gap-2 p-2">
      <section className="w-full h-10 "></section>
      <section className="w-full flex-1 flex flex-col gap-2 ">
        <button className="flex items-center gap-2 justify-start px-4 py-2 capitalize text-[13px] text-white cursor-pointer select-none outline-none hover:bg-neutral-800/20 rounded-lg">
          <Plus size={13} color="white" />
          nueva oferta
        </button>
        <button className="flex items-center gap-2 justify-start px-4 py-2 capitalize text-[13px] text-white cursor-pointer select-none outline-none hover:bg-neutral-800/20 rounded-lg">
          <Search size={13} color="white" />
          Buscar
        </button>
      </section>
      <section className="w-full h-10"></section>
    </aside>
  );
}
