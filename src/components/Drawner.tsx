import { useDrawner } from "../store/Drawner";

export default function Drawner() {
  const isOpen = useDrawner((state) => state.isOpen);
  const labelDrawner = useDrawner((state) => state.label);
  const setLabel = useDrawner((state) => state.setLabel);

  if (isOpen) {
    if (labelDrawner == "Oferta")
      return (
        <div className="w-150 h-100 bottom-0 left-1/2 -translate-x-1/2 m-0 bg-amber-300 border border-neutral-700"></div>
      );

    if (labelDrawner == "Busqueda")
      return (
        <div className="w-150 h-100 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2  bg-amber-300 border border-neutral-700"></div>
      );
  } else {
    setLabel("");
    return;
  }
}
