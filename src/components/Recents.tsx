import { ArrowRightFromLine, Clock } from "lucide-react";

type status = "Pendiente" | "Contratado" | "Rechazado";

interface RecentItemTypes {
  label: string;
  status: status;
  index: number;
}

function RecentItem({ label, status, index }: RecentItemTypes) {
  return (
    <div className="w-full h-10 flex items-center gap-2" key={index}>
      <section className="h-full flex-1 flex items-center gap-2">
        <Clock size={13} color="black" />
        <p className="text-[13px] select-none">{label}</p>
      </section>
      <section className="w-30 h-full flex items-center justify-center">
        <p
          className={`text-[13px] select-none
            ${status == "Pendiente" && "text-yellow-500"}
            ${status == "Contratado" && "text-green-500"}
            ${status == "Rechazado" && "text-red-500"}
            `}
        >
          {status}
        </p>
      </section>
      <button className="w-10 h-full flex items-center justify-center cursor-pointer hover:bg-neutral-100 rounded-lg">
        <ArrowRightFromLine size={13} color="black" />
      </button>
    </div>
  );
}

export default function Recents() {
  return (
    <section className="w-full h-70 flex flex-col gap-1  p-2 overflow-auto ">
      <div className="flex-1 h-10 flex items-center gap-2 pl-2 shrink-0">
        <Clock size={14} color="black" />
        <p className="text-[13px] text-black">Recientes</p>
        <p className="text-[10px] text-black pl-5">De los ultimos 7 dias</p>
      </div>
      <div className="w-full flex flex-col gap-1 flex-1 pl-2 rounded-lg shrink-0">
        <RecentItem
          index={1}
          status="Pendiente"
          label="Lorem ipsum dolor sit amet"
        />
        <RecentItem
          index={2}
          status="Rechazado"
          label="Lorem ipsum dolor sit amet"
        />
        <RecentItem
          index={3}
          status="Pendiente"
          label="Lorem ipsum dolor sit amet"
        />
        <RecentItem
          index={4}
          status="Contratado"
          label="Lorem ipsum dolor sit amet"
        />
        <RecentItem
          index={5}
          status="Rechazado"
          label="Lorem ipsum dolor sit amet"
        />
      </div>
    </section>
  );
}
