import { useEffect } from "react";
import { useDrawner } from "../store/Drawner";
import Oferta from "./Oferta";
import SearchPalette from "./Seach";

export default function Drawner() {
  const isOpen = useDrawner((state) => state.isOpen);
  const labelDrawner = useDrawner((state) => state.label);
  const setLabel = useDrawner((state) => state.setLabel);

  useEffect(() => {
    if (!isOpen) setLabel("");
  }, [isOpen, setLabel]);

  if (!isOpen) return null;

  switch (labelDrawner) {
    case "Oferta":
      return (
        <div className="w-full h-full fixed z-20 bg-black/5  backdrop-blur-lg border border-white/20 shadow-lg">
          <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-150 h-100 rounded-lg bg-[#121212] border border-neutral-700 overflow-hidden">
            <Oferta />
          </div>
        </div>
      );

    case "Busqueda":
      return (
        <div className="w-full h-full fixed z-20 bg-black/5  backdrop-blur-lg border border-white/20 shadow-lg">
          <div className=" max-h-80 overflow-y-auto over scrollbar-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-150 h-100 rounded-lg bg-[#121212] border border-neutral-700 overflow-hidden ">
            <SearchPalette />
          </div>
        </div>
      );

    default:
      return null;
  }
}
