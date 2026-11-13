import { useCallback, useEffect, useRef, useState } from "react";
import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import { getVersion } from "@tauri-apps/api/app";
import { appDataDir } from "@tauri-apps/api/path";
import { revealItemInDir, openUrl } from "@tauri-apps/plugin-opener";
import {
  Bell,
  Boxes,
  CircleDollarSign,
  Database,
  Info,
  Keyboard,
  User,
  type LucideIcon,
} from "lucide-react";
import Drawer from "../drawer/Drawer";
import InlineField from "../fields/InlineField";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useSettingsStore } from "../../store/useSettings";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import {
  clearAllData,
  exportAllData,
  importAllData,
  listBenefits,
  listOpportunities,
  opportunitiesToCsv,
  removeBenefit,
  countBenefitUsage,
  upsertBenefitByName,
  validateImport,
  type Benefit,
  type ExportPayload,
  type ImportSummary,
  type Settings,
  type SalaryPeriod,
} from "../../db";

const REPO_URL = "https://github.com/ale/woop";
const DB_FILE = "woop.db";

const SECTIONS: { id: string; label: string; icon: LucideIcon }[] = [
  { id: "general", label: "General", icon: User },
  { id: "salary", label: "Sueldos", icon: CircleDollarSign },
  { id: "benefits", label: "Beneficios", icon: Boxes },
  { id: "reminders", label: "Recordatorios", icon: Bell },
  { id: "data", label: "Datos", icon: Database },
  { id: "shortcuts", label: "Atajos", icon: Keyboard },
  { id: "about", label: "Acerca de", icon: Info },
];

const CURRENCIES = ["MXN", "USD", "COP", "EUR", "ARS", "CLP"];
const PERIODS: { value: SalaryPeriod; label: string }[] = [
  { value: "hourly", label: "Hora" },
  { value: "daily", label: "Día" },
  { value: "weekly", label: "Semana" },
  { value: "biweekly", label: "Quincena" },
  { value: "monthly", label: "Mes" },
  { value: "project", label: "Proyecto" },
];
const REMINDERS = [
  { value: "0", label: "Desactivado" },
  { value: "10", label: "10 minutos" },
  { value: "30", label: "30 minutos" },
  { value: "60", label: "60 minutos" },
];
const LOCALES = [
  { value: "es-MX", label: "Español (México)" },
  { value: "en-US", label: "English (US)" },
];
const DATE_FORMATS = [
  { value: "long", label: "31 de Noviembre del 2026" },
  { value: "short", label: "31/11/2026" },
];

const isMac = navigator.userAgent.includes("Mac");
const MOD = isMac ? "⌘" : "Ctrl";

function useSavedFlash() {
  const [saved, setSaved] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const flash = useCallback(async (fn: () => Promise<void>) => {
    await fn();
    setSaved(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSaved(false), 1500);
  }, []);
  return { saved, flash };
}

function SavedIndicator({ show }: { show: boolean }) {
  return (
    <span
      className={`text-[12px] text-neutral-500 transition-opacity duration-300 ${
        show ? "opacity-100" : "opacity-0"
      }`}
    >
      Guardado
    </span>
  );
}

function Row({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-4 border-b border-neutral-200 py-3.5 last:border-b-0">
      <div className="w-[220px] shrink-0">
        <p className="text-[13px] text-neutral-900">{label}</p>
        {description && (
          <p className="mt-0.5 text-[12px] text-neutral-500">{description}</p>
        )}
      </div>
      <div className="flex min-w-0 flex-1 items-center">{children}</div>
    </div>
  );
}

function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-8 w-full max-w-56 cursor-pointer rounded-lg border border-neutral-200 bg-white px-2 text-[13px] text-neutral-900 outline-none focus:border-neutral-300"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors ${
        checked ? "bg-neutral-900" : "bg-neutral-300"
      }`}
    >
      <span
        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
          checked ? "left-[18px]" : "left-0.5"
        }`}
      />
    </button>
  );
}

type Ctx = {
  settings: Settings;
  saved: boolean;
  flash: (fn: () => Promise<void>) => Promise<void>;
  update: <K extends keyof Settings>(k: K, v: Settings[K]) => Promise<void>;
};

function GeneralSection({ settings, saved, flash, update }: Ctx) {
  return (
    <div>
      <Row label="Nombre de usuario" description="Se muestra en el panel principal.">
        <InlineField
          value={settings.userName}
          onChange={(v) => flash(() => update("userName", v))}
          placeholder="Tu nombre"
          className="w-full max-w-56"
        />
      </Row>
      <Row label="Idioma" description="Idioma de la interfaz.">
        <Select
          value={settings.locale}
          onChange={(v) => flash(() => update("locale", v))}
          options={LOCALES}
        />
      </Row>
      <Row label="Primer día de la semana" description="Afecta al calendario.">
        <Select
          value={settings.firstDayOfWeek}
          onChange={(v) =>
            flash(() => update("firstDayOfWeek", v as Settings["firstDayOfWeek"]))
          }
          options={[
            { value: "0", label: "Domingo" },
            { value: "1", label: "Lunes" },
          ]}
        />
      </Row>
      <Row label="Formato de fecha" description="Cómo se muestran las fechas.">
        <Select
          value={settings.dateFormat}
          onChange={(v) =>
            flash(() => update("dateFormat", v as Settings["dateFormat"]))
          }
          options={DATE_FORMATS}
        />
      </Row>
      <SavedIndicator show={saved} />
    </div>
  );
}

function SalarySection({ settings, saved, flash, update }: Ctx) {
  return (
    <div>
      <Row label="Moneda por defecto" description="Se usa en nuevos sueldos.">
        <Select
          value={settings.currency}
          onChange={(v) => flash(() => update("currency", v))}
          options={CURRENCIES.map((c) => ({ value: c, label: c }))}
        />
      </Row>
      <Row label="Periodo de sueldo" description="Periodicidad por defecto.">
        <Select
          value={settings.salaryPeriod}
          onChange={(v) =>
            flash(() => update("salaryPeriod", v as SalaryPeriod))
          }
          options={PERIODS}
        />
      </Row>
      <SavedIndicator show={saved} />
    </div>
  );
}

function BenefitsSection({ saved, flash }: Omit<Ctx, "settings" | "update">) {
  const [items, setItems] = useState<Benefit[]>([]);
  const [input, setInput] = useState("");
  const [pendingDelete, setPendingDelete] = useState<Benefit | null>(null);

  const reload = useCallback(() => listBenefits().then(setItems), []);
  useEffect(() => {
    reload();
  }, [reload]);

  const add = () =>
    flash(async () => {
      const name = input.trim();
      if (!name) return;
      await upsertBenefitByName(name);
      setInput("");
      await reload();
    });

  const requestDelete = async (b: Benefit) => {
    const usage = await countBenefitUsage(b.id);
    if (usage > 0) {
      setPendingDelete(b);
    } else {
      await flash(async () => {
        await removeBenefit(b.id);
        await reload();
      });
    }
  };

  const confirmDelete = () =>
    flash(async () => {
      if (pendingDelete) {
        await removeBenefit(pendingDelete.id);
        setPendingDelete(null);
        await reload();
      }
    });

  return (
    <div>
      <p className="mb-3 text-[12px] text-neutral-500">
        Catálogo de beneficios reutilizables en las ofertas.
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        {items.map((b) => (
          <span
            key={b.id}
            className="flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[12px] text-blue-600"
          >
            {b.name}
            <button
              type="button"
              onClick={() => requestDelete(b)}
              aria-label={`Quitar ${b.name}`}
              className="cursor-pointer hover:text-blue-800"
            >
              ×
            </button>
          </span>
        ))}
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
          placeholder="+ Agregar"
          className="w-28 bg-transparent text-[13px] outline-none placeholder:text-neutral-400"
        />
      </div>
      {pendingDelete && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
          <p className="flex-1 text-[12px] text-amber-700">
            «{pendingDelete.name}» está en uso. ¿Eliminar de todas formas?
          </p>
          <button
            onClick={confirmDelete}
            className="cursor-pointer rounded-md bg-amber-600 px-2 py-1 text-[12px] text-white"
          >
            Eliminar
          </button>
          <button
            onClick={() => setPendingDelete(null)}
            className="cursor-pointer rounded-md px-2 py-1 text-[12px] text-neutral-600 hover:bg-neutral-100"
          >
            Cancelar
          </button>
        </div>
      )}
      <div className="pt-4">
        <SavedIndicator show={saved} />
      </div>
    </div>
  );
}

function RemindersSection({ settings, saved, flash, update }: Ctx) {
  return (
    <div>
      <Row label="Avisar antes de un evento" description="Notificación previa.">
        <Select
          value={settings.reminderMinutes}
          onChange={(v) =>
            flash(() =>
              update("reminderMinutes", v as Settings["reminderMinutes"]),
            )
          }
          options={REMINDERS}
        />
      </Row>
      <Row label="Mostrar hora del evento" description="En el panel «Esta semana».">
        <Toggle
          checked={settings.showEventTime}
          onChange={(v) => flash(() => update("showEventTime", v))}
          label="Mostrar hora del evento"
        />
      </Row>
      <SavedIndicator show={saved} />
    </div>
  );
}

function DataSection({ saved, flash }: Omit<Ctx, "settings" | "update">) {
  const refreshAll = useOpportunitiesStore((s) => s.refresh);
  const refreshSettings = useSettingsStore((s) => s.refresh);
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<{
    data: ExportPayload;
    summary: ImportSummary;
  } | null>(null);
  const [importError, setImportError] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [dbPath, setDbPath] = useState("");

  useEffect(() => {
    appDataDir().then((dir) => setDbPath(`${dir}/${DB_FILE}`));
  }, []);

  const exportJson = () =>
    flash(async () => {
      const path = await save({
        defaultPath: "woop-backup.json",
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (!path) return;
      const payload = await exportAllData();
      await writeTextFile(path, JSON.stringify(payload, null, 2));
      await revealItemInDir(path);
    });

  const exportCsv = () =>
    flash(async () => {
      const path = await save({
        defaultPath: "woop-ofertas.csv",
        filters: [{ name: "CSV", extensions: ["csv"] }],
      });
      if (!path) return;
      const rows = await listOpportunities();
      await writeTextFile(path, opportunitiesToCsv(rows));
      await revealItemInDir(path);
    });

  const onImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const summary = validateImport(parsed);
      if (!summary) {
        setImportError("El archivo no tiene el formato de respaldo de woop.");
        return;
      }
      setImportError("");
      setPendingImport({ data: parsed as ExportPayload, summary });
    } catch {
      setImportError("No se pudo leer el archivo JSON.");
    }
  };

  const runImport = () =>
    flash(async () => {
      if (!pendingImport) return;
      await importAllData(pendingImport.data);
      await Promise.all([refreshAll(), refreshSettings()]);
      setPendingImport(null);
    });

  const deleteAll = () =>
    flash(async () => {
      await clearAllData();
      await Promise.all([refreshAll(), refreshSettings()]);
      setConfirmText("");
    });

  return (
    <div>
      <Row label="Exportar" description="Copia de seguridad de todos los datos.">
        <div className="flex gap-2">
          <button
            onClick={exportJson}
            className="cursor-pointer rounded-lg border border-neutral-200 px-3 py-1.5 text-[13px] hover:bg-neutral-100"
          >
            JSON
          </button>
          <button
            onClick={exportCsv}
            className="cursor-pointer rounded-lg border border-neutral-200 px-3 py-1.5 text-[13px] hover:bg-neutral-100"
          >
            CSV
          </button>
        </div>
      </Row>
      <Row label="Importar" description="Restaura un respaldo JSON.">
        <div className="flex flex-col gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              onImportFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            onClick={() => fileRef.current?.click()}
            className="w-fit cursor-pointer rounded-lg border border-neutral-200 px-3 py-1.5 text-[13px] hover:bg-neutral-100"
          >
            Elegir archivo…
          </button>
          {importError && (
            <p className="text-[12px] text-red-500">{importError}</p>
          )}
          {pendingImport && (
            <div className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2">
              <p className="flex-1 text-[12px] text-neutral-600">
                Se importarán {pendingImport.summary.opportunities} ofertas,{" "}
                {pendingImport.summary.benefits} beneficios,{" "}
                {pendingImport.summary.events} eventos y{" "}
                {pendingImport.summary.settings} ajustes.
              </p>
              <button
                onClick={runImport}
                className="cursor-pointer rounded-md bg-neutral-900 px-2 py-1 text-[12px] text-white"
              >
                Importar
              </button>
              <button
                onClick={() => setPendingImport(null)}
                className="cursor-pointer rounded-md px-2 py-1 text-[12px] text-neutral-600 hover:bg-neutral-100"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </Row>

      <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4">
        <p className="text-[13px] font-medium text-red-500">
          Zona de peligro
        </p>
        <p className="mt-1 text-[12px] text-neutral-500">
          Borra todas las ofertas, beneficios, eventos y ajustes. Escribe
          «BORRAR» para confirmar.
        </p>
        <div className="mt-3 flex items-center gap-2">
          <input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="BORRAR"
            className="h-8 w-40 rounded-lg border border-red-200 bg-white px-2 text-[13px] outline-none focus:border-red-400"
          />
          <button
            disabled={confirmText !== "BORRAR"}
            onClick={deleteAll}
            className="cursor-pointer rounded-lg bg-red-500 px-3 py-1.5 text-[13px] text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            Borrar todos los datos
          </button>
        </div>
      </div>
      <div className="pt-4">
        <SavedIndicator show={saved} />
      </div>
      {dbPath && <p className="mt-4 text-[12px] text-neutral-400">{dbPath}</p>}
    </div>
  );
}

function ShortcutsSection() {
  const rows: [string, string][] = [
    ["Búsqueda", `${MOD} K`],
    ["Nueva oferta", `${MOD} N`],
    ["Opciones", `${MOD} ,`],
    ["Cerrar", "Esc"],
  ];
  return (
    <table className="w-full max-w-md text-[13px]">
      <tbody>
        {rows.map(([label, keys]) => (
          <tr key={label} className="border-b border-neutral-200 last:border-b-0">
            <td className="py-2.5 text-neutral-900">{label}</td>
            <td className="py-2.5 text-right">
              <kbd className="rounded-md border border-neutral-200 bg-neutral-50 px-1.5 py-0.5 text-[12px] text-neutral-600">
                {keys}
              </kbd>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function AboutSection() {
  const [version, setVersion] = useState("");
  const [dbPath, setDbPath] = useState("");

  useEffect(() => {
    getVersion().then(setVersion);
    appDataDir().then((dir) => setDbPath(`${dir}/${DB_FILE}`));
  }, []);

  return (
    <div className="flex flex-col gap-3 text-[13px]">
      <div className="flex items-center gap-2">
        <span className="w-40 text-neutral-500">Versión</span>
        <span className="text-neutral-900">{version || "…"}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="w-40 text-neutral-500">Repositorio</span>
        <button
          onClick={() => openUrl(REPO_URL)}
          className="cursor-pointer text-blue-600 hover:text-blue-700 hover:underline"
        >
          GitHub
        </button>
      </div>
      <div className="flex items-center gap-2">
        <span className="w-40 shrink-0 text-neutral-500">Base de datos</span>
        <span className="min-w-0 flex-1 truncate text-neutral-900">{dbPath}</span>
        <button
          onClick={() => dbPath && revealItemInDir(dbPath)}
          className="shrink-0 cursor-pointer rounded-lg border border-neutral-200 px-2.5 py-1 text-[12px] hover:bg-neutral-100"
        >
          Mostrar en carpeta
        </button>
      </div>
    </div>
  );
}

export default function SettingsDrawer() {
  const { view, close } = useDrawerStore();
  const open = view === "settings";
  const { settings, update } = useSettingsStore();
  const { saved, flash } = useSavedFlash();
  const [section, setSection] = useState("general");

  useEffect(() => {
    if (open) setSection("general");
  }, [open]);

  const ctx: Ctx | null = settings
    ? { settings, saved, flash, update }
    : null;

  return (
    <Drawer
      open={open}
      onClose={close}
      variant="center"
      width={860}
      title="Opciones"
      className="h-[556px]"
    >
      <div className="flex h-full min-h-0 flex-col sm:flex-row">
        <nav
          aria-label="Secciones de opciones"
          className="flex w-full shrink-0 gap-0.5 overflow-x-auto border-b border-neutral-100 p-2 sm:w-[200px] sm:flex-col sm:overflow-visible sm:border-b-0 sm:border-r"
        >
          {SECTIONS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setSection(id)}
              aria-current={section === id ? "page" : undefined}
              className={`flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-[13px] ${
                section === id
                  ? "bg-neutral-100 font-medium text-neutral-900"
                  : "text-neutral-500 hover:bg-neutral-50 hover:text-neutral-900"
              }`}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </nav>
        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          {!ctx ? (
            <p className="text-[13px] text-neutral-400">Cargando…</p>
          ) : (
            <>
              {section === "general" && <GeneralSection {...ctx} />}
              {section === "salary" && <SalarySection {...ctx} />}
              {section === "benefits" && <BenefitsSection {...ctx} />}
              {section === "reminders" && <RemindersSection {...ctx} />}
              {section === "data" && <DataSection {...ctx} />}
              {section === "shortcuts" && <ShortcutsSection />}
              {section === "about" && <AboutSection />}
            </>
          )}
        </div>
      </div>
    </Drawer>
  );
}
