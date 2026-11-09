import { useEffect, useRef } from "react";

export default function Drawner() {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="w-200 h-100 bg-[#121212] fixed rounded-lg top-auto bottom-0 left-1/2 -translate-x-1/2
                 backdrop:bg-black/50 backdrop:backdrop-blur-sm outline-none"
    ></dialog>
  );
}
