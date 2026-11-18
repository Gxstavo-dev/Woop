import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useT, useLocale } from "../i18n/useT";
import { useSettingsStore } from "../store/useSettings";

const DOW_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

type Props = {
  eventos?: Date[];
  citas?: Date[];
  inicial?: Date;
  onSelect?: (fecha: Date) => void;
};

export default function Calendario({
  eventos = [],
  citas = [],
  inicial = new Date(),
  onSelect,
}: Props) {
  const t = useT();
  const locale = useLocale();
  const firstDay = useSettingsStore((s) => s.settings?.firstDayOfWeek) === "1" ? 1 : 0;

  const [mes, setMes] = useState(
    new Date(inicial.getFullYear(), inicial.getMonth(), 1),
  );
  const [seleccion, setSeleccion] = useState<Date>(inicial);

  const conEvento = new Set(eventos.map(key));
  const conCita = new Set(citas.map(key));

  const semana = [...DOW_KEYS.slice(firstDay), ...DOW_KEYS.slice(0, firstDay)];

  // Primer día visible según firstDayOfWeek (puede ser del mes anterior) + 42 días (6 filas)
  const offset = (mes.getDay() - firstDay + 7) % 7;
  const inicio = new Date(mes);
  inicio.setDate(1 - offset);
  const dias = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(inicio);
    d.setDate(inicio.getDate() + i);
    return d;
  });

  const cambiarMes = (delta: number) =>
    setMes(new Date(mes.getFullYear(), mes.getMonth() + delta, 1));

  const nombreMes = mes.toLocaleDateString(locale, { month: "long" });

  return (
    <div className="w-full max-w-sm text-sm text-neutral-900">
      {/* Encabezado */}
      <div className="mb-4 flex items-center gap-2">
        <p className="text-[13px] font-medium capitalize-none">
          {nombreMes}{" "}
          <span className="text-neutral-400">{mes.getFullYear()}</span>
        </p>
        <div className="flex flex-col text-neutral-400">
          <button
            onClick={() => cambiarMes(-1)}
            aria-label={t("chart.prevMonth")}
            className="hover:text-neutral-900 cursor-pointer"
          >
            <ChevronUp size={12} />
          </button>
          <button
            onClick={() => cambiarMes(1)}
            aria-label={t("chart.nextMonth")}
            className="hover:text-neutral-900 cursor-pointer"
          >
            <ChevronDown size={12} />
          </button>
        </div>
      </div>

      {/* Días de la semana */}
      <div className="mb-2 grid grid-cols-7 text-center text-xs text-neutral-500">
        {semana.map((d) => (
          <span key={d}>{t(`calendar.dow.${d}`)}</span>
        ))}
      </div>

      {/* Días */}
      <div className="grid grid-cols-7 gap-y-2">
        {dias.map((d) => {
          const delMes = d.getMonth() === mes.getMonth();
          const tieneEvento = conEvento.has(key(d));
          const tieneCita = conCita.has(key(d));
          const activo = key(d) === key(seleccion);

          return (
            <button
              key={key(d)}
              onClick={() => {
                setSeleccion(d);
                onSelect?.(d);
              }}
              className={[
                "mx-auto flex size-9 cursor-pointer items-center justify-center rounded-lg text-[13px] transition-colors",
                activo
                  ? "bg-neutral-900 text-white"
                  : tieneCita
                    ? "bg-blue-100 text-blue-900 hover:bg-blue-200"
                    : tieneEvento
                      ? "bg-neutral-200 hover:bg-neutral-300"
                      : "hover:bg-neutral-100",
                !delMes && !activo ? "text-neutral-400" : "",
              ].join(" ")}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>

      {/* Leyenda */}
      <div className="mt-3 flex items-center gap-4 text-[11px] text-neutral-500">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-neutral-200" />
          {t("calendar.legendOffer")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-blue-100" />
          {t("calendar.legendEvent")}
        </span>
      </div>
    </div>
  );
}
