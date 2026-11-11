import { Banknote, Link, MapPin, X } from "lucide-react";
import { useDrawner } from "../store/Drawner";
import { useState } from "react";

export default function Oferta() {
  const toggleDrawner = useDrawner((state) => state.toggle);
  const setLabel = useDrawner((state) => state.setLabel);
  const tipoOferta = "Freelance";
  const linkOferta = "www.indeed.com";
  const ubicacionOferta =
    "Carrera 45 #26-85, Barrio La Candelaria, Medellín, Antioquia";
  const sueldo = 100.5;

  const [job, setJob] = useState<string>("");

  const closeDrowner = () => {
    setLabel("");
    toggleDrawner(false);
  };

  function Footer() {
    return (
      <section className="w-full h-10  flex items-center justify-end gap-2 py-2">
        <button className="px-4 py-2 text-[13px] text-white bg-[#202020] rounded-lg cursor-pointer">
          Guardar
        </button>
        <button
          onClick={() => closeDrowner()}
          className="px-4 py-2 text-[13px] text-white bg-[#202020] rounded-lg cursor-pointer"
        >
          Cancelar
        </button>
      </section>
    );
  }

  return (
    <section className="w-full h-full flex flex-col gap-2 p-2">
      <div className="w-full h-7 flex items-center justify-between">
        <p className="text-[13px] text-white">Tipo de oferta: {tipoOferta}</p>
        <button onClick={() => closeDrowner()} className="p-3 cursor-pointer">
          <X size={14} color="white" />
        </button>
      </div>
      <div className="w-full flex-1 flex flex-col gap-6 ">
        <section className="w-full h-10 flex ">
          <input
            value={job}
            placeholder="Nombre de la empresa"
            type="text"
            className="w-full px-5 py-4 cursor-pointer outline-none text-white"
            onChange={(e) => {
              setJob(e.target.value);
            }}
          />
        </section>
        <div>
          <section className="w-full h-10  flex gap-2 ">
            <Link size={13} color="white" />
            <p className="text-[13px] text-white">
              Link de donde viste la oferta
              <span className="text-blue-800">{linkOferta}</span>
            </p>
          </section>
          <section className="w-full h-10  flex gap-2 ">
            <MapPin size={13} color="white" />
            <p className="text-[13px] text-white">
              Ubicacion
              <span className="text-neutral-700">{ubicacionOferta}</span>
            </p>
          </section>
          <section className="w-full h-10 flex gap-2 ">
            <Banknote size={13} color="white" />
            <p className="text-[13px] text-white">
              Sueldo
              <span className="text-neutral-700">$ {sueldo}</span>
            </p>
          </section>
        </div>
      </div>
      <Footer />
    </section>
  );
}
