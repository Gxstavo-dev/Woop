import { useMemo, useState } from "react";
import Calendario from "../Calendario";
import Agenda from "../Agenda";
import DayPickerDrawer from "../drawers/DayPickerDrawer";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import { useDrawerStore } from "../../store/useDrawerStore";
import type { Opportunity } from "../../db";

const dayKey = (d: Date) =>
  `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export default function CalendarPanel({ variant }: { variant?: string }) {
  const opportunities = useOpportunitiesStore((s) => s.opportunities);
  const events = useOpportunitiesStore((s) => s.events);
  const openDetail = useDrawerStore((s) => s.openDetail);

  const [picker, setPicker] = useState<{
    date: Date;
    opps: Opportunity[];
  } | null>(null);

  const fechasRegistro = useMemo(
    () => opportunities.map((o) => new Date(o.applied_at)),
    [opportunities],
  );
  const fechasCitas = useMemo(
    () => events.map((e) => new Date(e.starts_at)),
    [events],
  );

  const handleSelectDay = (fecha: Date) => {
    const k = dayKey(fecha);
    const opps = opportunities.filter(
      (o) => dayKey(new Date(o.applied_at)) === k,
    );
    if (opps.length === 0) return;
    if (opps.length === 1) {
      openDetail(opps[0].id);
    } else {
      setPicker({ date: fecha, opps });
    }
  };

  return (
    <div
      data-panel="calendar"
      className="shrink-0 overflow-y-auto max-h-80 lg:max-h-none"
    >
      {variant === "agenda" ? (
        <Agenda />
      ) : (
        <Calendario
          eventos={fechasRegistro}
          citas={fechasCitas}
          onSelect={handleSelectDay}
        />
      )}
      <DayPickerDrawer
        open={picker !== null}
        onClose={() => setPicker(null)}
        date={picker?.date ?? null}
        opportunities={picker?.opps ?? []}
        onSelect={(opp) => {
          setPicker(null);
          openDetail(opp.id);
        }}
      />
    </div>
  );
}
