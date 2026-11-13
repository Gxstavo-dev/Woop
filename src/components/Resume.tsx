import Calendario from "./Calendario";
import Charts from "./Chart";

export default function Resume() {
  return (
    <section className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3">
      <Charts />
      <div className="shrink-0 overflow-y-auto max-h-80 lg:max-h-none">
        <Calendario />
      </div>
    </section>
  );
}
