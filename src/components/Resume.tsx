import Calendario from "./Calendario";
import Charts from "./Chart";

export default function Resume() {
  return (
    <section className="w-full flex gap-3 items-center p-2">
      <Charts />
      <Calendario />
    </section>
  );
}
