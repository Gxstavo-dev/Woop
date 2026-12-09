import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { motion } from "motion/react";
import { useT, useLocale } from "../i18n/useT";
import { useSettingsStore } from "../store/useSettings";
import { fadeUp, softSpring } from "../ui/motion";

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
    <motion.article
      variants={fadeUp}
      className="card flex h-full flex-col p-5"
    >
      <header className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[13px] font-medium">{t("home.calendar")}</h2>
          <p className="mt-0.5 text-[11px] capitalize text-neutral-400">
            {nombreMes} {mes.getFullYear()}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => cambiarMes(-1)}
            aria-label={t("chart.prevMonth")}
            className="icon-btn size-7"
          >
            <ChevronLeft size={13} />
          </button>
          <button
            onClick={() => cambiarMes(1)}
            aria-label={t("chart.nextMonth")}
            className="icon-btn size-7"
          >
            <ChevronRight size={13} />
          </button>
        </div>
      </header>

      <div className="mt-4 grid grid-cols-7 text-center">
        {semana.map((d) => (
          <span
            key={d}
            className="font-mono text-[8.5px] uppercase tracking-[0.06em] text-neutral-400"
          >
            {t(`calendar.dow.${d}`)}
          </span>
        ))}
      </div>

      <motion.div
        key={`${mes.getFullYear()}-${mes.getMonth()}`}
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        transition={softSpring}
        className="mt-1.5 grid grid-cols-7 gap-y-0.5"
      >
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
                "relative mx-auto flex size-8 cursor-pointer flex-col items-center justify-center rounded-full text-[12px] transition-colors",
                activo
                  ? "bg-neutral-900 font-medium text-white"
                  : delMes
                    ? "text-neutral-700 hover:bg-neutral-100"
                    : "text-neutral-300 hover:bg-neutral-50",
              ].join(" ")}
            >
              {d.getDate()}
              <span className="absolute bottom-1 flex h-0.5 items-center gap-0.5">
                {tieneCita && (
                  <span
                    className={`size-1 rounded-full ${activo ? "bg-white" : "bg-blue-600"}`}
                  />
                )}
                {tieneEvento && (
                  <span
                    className={`size-1 rounded-full ${activo ? "bg-white/60" : "bg-neutral-300"}`}
                  />
                )}
              </span>
            </button>
          );
        })}
      </motion.div>

      <div className="mt-auto flex items-center gap-4 pt-3 font-mono text-[8.5px] uppercase tracking-[0.08em] text-neutral-400">
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-neutral-300" />
          {t("calendar.legendOffer")}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-blue-600" />
          {t("calendar.legendEvent")}
        </span>
      </div>
    </motion.article>
  );
}
