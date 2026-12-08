import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { join } from "@tauri-apps/api/path";
import { open as openDialog, save } from "@tauri-apps/plugin-dialog";
import { mkdir, remove, writeTextFile } from "@tauri-apps/plugin-fs";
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
  Palette,
  Puzzle,
  User,
} from "lucide-react";
import { checkNotifyPermission, type NotifyPermission } from "../../lib/notifications";
import { parseFollowUpStatuses } from "../../db";
import Drawer from "../drawer/Drawer";
import InlineField from "../fields/InlineField";
import StyledSelect from "../fields/StyledSelect";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useSettingsStore } from "../../store/useSettings";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import { useT } from "../../i18n/useT";
import { pickImageDataUrl } from "../../utils/image";
import {
  installPlugin,
  langPluginList,
  parseDisabled,
  pluginsDirPath,
  themeMap,
  usePlugins,
  type PluginEntry,
} from "../../plugins";
import {
  clearAllData,
  CSV_COLUMNS,
  exportAllData,
  importAllData,
  listBenefits,
  listOpportunitiesForCsv,
  listRawEvents,
  listTrashedEvents,
  listTrashedOpportunities,
  opportunitiesToCsv,
  purgeEvent,
  purgeExpiredEvents,
  purgeExpiredTrash,
  purgeOpportunity,
  removeBenefit,
  restoreEvent,
  restoreOpportunity,
  countBenefitUsage,
  upsertBenefitByName,
  validateImport,
  type Benefit,
  type ExportPayload,
  type ImportSummary,
  type Settings,
  type SalaryPeriod,
} from "../../db";
import { buildICalendar, type IcsEventInput } from "../../lib/ics";
import {
  loadBackupPayload,
  readBackupPreview,
  runBackup,
  type BackupPreview,
} from "../../lib/backup";
import CsvImportPanel from "../CsvImportPanel";

const REPO_URL = "https://github.com/ale/woop";
const DB_FILE = "woop.db";
// Envía la página actual a woop://new (deep link). Documentado en docs/deep-links.md.
const BOOKMARKLET =
  "javascript:(()=>{var u=encodeURIComponent(location.href),t=encodeURIComponent(document.title);window.open('woop://new?url='+u+'&title='+t)})()";

const SECTIONS = [
  { id: "general", icon: User },
  { id: "appearance", icon: Palette },
  { id: "plugins", icon: Puzzle },
  { id: "salary", icon: CircleDollarSign },
  { id: "benefits", icon: Boxes },
  { id: "reminders", icon: Bell },
  { id: "data", icon: Database },
  { id: "shortcuts", icon: Keyboard },
  { id: "about", icon: Info },
] as const;

const CURRENCIES = ["MXN", "USD", "COP", "EUR", "ARS", "CLP"];
const PERIODS: SalaryPeriod[] = [
  "hourly",
  "daily",
  "weekly",
  "biweekly",
  "monthly",
  "project",
];
const REMINDER_VALUES = ["0", "10", "30", "60"] as const;
const LOCALES = [
  { value: "es-MX", label: "Español (México)" },
  { value: "en-US", label: "English (US)" },
];
const DATE_FORMAT_VALUES = ["long", "short"] as const;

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
    <StyledSelect
      value={value}
      onChange={onChange}
      options={options}
      className="w-full max-w-56"
    />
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

function AvatarPreview({
  avatar,
  userName,
  size = "md",
}: {
  avatar: string;
  userName: string;
  size?: "md" | "lg";
}) {
  const dim = size === "lg" ? "h-10 w-10 text-sm" : "h-6 w-6 text-[10px]";
  if (avatar.startsWith("data:image")) {
    return (
      <img
        src={avatar}
        alt=""
        className={`${dim} shrink-0 rounded-full object-cover`}
      />
    );
  }
  if (avatar.trim()) {
    return (
      <span
        className={`${dim} flex shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-700`}
      >
        {avatar}
      </span>
    );
  }
  return (
    <span
      className={`${dim} flex shrink-0 items-center justify-center rounded-full bg-neutral-200 font-medium text-neutral-600`}
    >
      {(userName.trim() || "W").slice(0, 1).toUpperCase()}
    </span>
  );
}

function GeneralSection({ settings, saved, flash, update }: Ctx) {
  const t = useT();
  const pluginEntries = usePlugins((s) => s.entries);
  const [picking, setPicking] = useState(false);
  const localeOptions = useMemo(() => {
    const plugins = langPluginList(pluginEntries, settings.disabledPlugins);
    return [
      ...LOCALES,
      ...plugins
        .filter((p) => !LOCALES.some((l) => l.value === p.locale))
        .map((p) => ({ value: p.locale, label: p.name })),
    ];
  }, [pluginEntries, settings.disabledPlugins]);

  const pickAvatar = async () => {
    setPicking(true);
    try {
      const dataUrl = await pickImageDataUrl({ maxSize: 256 });
      if (dataUrl) await flash(() => update("avatar", dataUrl));
    } catch {
      // cancelado o imagen inválida
    } finally {
      setPicking(false);
    }
  };

  return (
    <div>
      <Row label={t("general.userName")} description={t("general.userNameDesc")}>
        <InlineField
          value={settings.userName}
          onChange={(v) => flash(() => update("userName", v))}
          placeholder={t("general.userNamePlaceholder")}
          className="w-full max-w-56"
        />
      </Row>
      <Row label={t("general.avatar")} description={t("general.avatarDesc")}>
        <div className="flex items-center gap-3">
          <AvatarPreview avatar={settings.avatar} userName={settings.userName} size="lg" />
          <button
            type="button"
            onClick={pickAvatar}
            disabled={picking}
            className="h-8 cursor-pointer rounded-lg border border-neutral-200 px-3 text-[13px] text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-50"
          >
            {picking ? t("general.picking") : t("general.selectImage")}
          </button>
          {settings.avatar.trim() !== "" && (
            <button
              type="button"
              onClick={() => flash(() => update("avatar", ""))}
              className="h-8 cursor-pointer rounded-lg px-3 text-[13px] text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-red-500"
            >
              {t("general.remove")}
            </button>
          )}
        </div>
      </Row>
      <Row label={t("general.theme")} description={t("general.themeDesc")}>
        <Select
          value={settings.theme}
          onChange={(v) =>
            flash(() => update("theme", v as Settings["theme"]))
          }
          options={[
            { value: "system", label: t("theme.system") },
            { value: "light", label: t("theme.light") },
            { value: "dark", label: t("theme.dark") },
          ]}
        />
      </Row>
      <Row label={t("general.language")} description={t("general.languageDesc")}>
        <Select
          value={settings.locale}
          onChange={(v) => flash(() => update("locale", v))}
          options={localeOptions}
        />
      </Row>
      <Row label={t("general.firstDay")} description={t("general.firstDayDesc")}>
        <Select
          value={settings.firstDayOfWeek}
          onChange={(v) =>
            flash(() => update("firstDayOfWeek", v as Settings["firstDayOfWeek"]))
          }
          options={[
            { value: "0", label: t("general.sunday") },
            { value: "1", label: t("general.monday") },
          ]}
        />
      </Row>
      <Row label={t("general.dateFormat")} description={t("general.dateFormatDesc")}>
        <Select
          value={settings.dateFormat}
          onChange={(v) =>
            flash(() => update("dateFormat", v as Settings["dateFormat"]))
          }
          options={DATE_FORMAT_VALUES.map((v) => ({
            value: v,
            label: t(v === "long" ? "general.dateFormatLong" : "general.dateFormatShort"),
          }))}
        />
      </Row>
      <Row label={t("general.closeToTray")} description={t("general.closeToTrayDesc")}>
        <Toggle
          checked={settings.closeToTray}
          onChange={(v) => flash(() => update("closeToTray", v))}
          label={t("general.closeToTray")}
        />
      </Row>
      <Row label={t("general.autoUpdate")} description={t("general.autoUpdateDesc")}>
        <Toggle
          checked={settings.autoUpdate}
          onChange={(v) => flash(() => update("autoUpdate", v))}
          label={t("general.autoUpdate")}
        />
      </Row>
      <SavedIndicator show={saved} />
    </div>
  );
}

const ACCENT_PRESETS = [
  { value: "", color: "#2563eb" },
  { value: "#7c3aed", color: "#7c3aed" },
  { value: "#059669", color: "#059669" },
  { value: "#e11d48", color: "#e11d48" },
  { value: "#d97706", color: "#d97706" },
  { value: "#0891b2", color: "#0891b2" },
];

function AppearanceSection({ settings, saved, flash, update }: Ctx) {
  const t = useT();
  const pluginEntries = usePlugins((s) => s.entries);
  const themePlugins = useMemo(
    () =>
      Object.values(themeMap(pluginEntries, settings.disabledPlugins)).map(
        (th) => ({ value: th.id, label: th.name }),
      ),
    [pluginEntries, settings.disabledPlugins],
  );

  const currentAccent = settings.accentColor || "#2563eb";

  return (
    <div>
      <Row
        label={t("appearance.colorTheme")}
        description={t("appearance.colorThemeDesc")}
      >
        <Select
          value={settings.colorTheme}
          onChange={(v) => flash(() => update("colorTheme", v))}
          options={[
            { value: "", label: t("appearance.themeDefault") },
            ...themePlugins,
          ]}
        />
      </Row>
      <Row label={t("appearance.accent")} description={t("appearance.accentDesc")}>
        <div className="flex flex-wrap items-center gap-2">
          {ACCENT_PRESETS.map((p) => (
            <button
              key={p.value || "default"}
              type="button"
              title={p.value ? p.value : t("appearance.accentDefault")}
              aria-label={p.value || t("appearance.accentDefault")}
              onClick={() => flash(() => update("accentColor", p.value))}
              className={`h-6 w-6 cursor-pointer rounded-full transition-transform hover:scale-110 ${
                (settings.accentColor || "") === p.value
                  ? "ring-2 ring-neutral-900 ring-offset-2 ring-offset-white"
                  : ""
              }`}
              style={{ backgroundColor: p.color }}
            />
          ))}
          <label
            className="relative flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-neutral-200"
            title={t("appearance.accentCustom")}
            style={{ backgroundColor: currentAccent }}
          >
            <input
              type="color"
              value={currentAccent}
              onChange={(e) => update("accentColor", e.target.value)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              aria-label={t("appearance.accentCustom")}
            />
          </label>
        </div>
      </Row>
      <SavedIndicator show={saved} />
    </div>
  );
}

function PluginsSection({ settings, saved, flash, update }: Ctx) {
  const t = useT();
  const entries = usePlugins((s) => s.entries);
  const loadPlugins = usePlugins((s) => s.load);
  const [pendingDelete, setPendingDelete] = useState<PluginEntry | null>(null);
  const [installing, setInstalling] = useState(false);
  const [installError, setInstallError] = useState("");
  const disabled = parseDisabled(settings.disabledPlugins);

  const install = async () => {
    setInstalling(true);
    setInstallError("");
    try {
      const src = await openDialog({ directory: true, multiple: true });
      if (!src) return;
      const dirs = Array.isArray(src) ? src : [src];
      const errors: string[] = [];
      for (const dir of dirs) {
        try {
          await installPlugin(dir);
        } catch (e) {
          errors.push(
            `${dir.split("/").pop()}: ${e instanceof Error ? e.message : String(e)}`,
          );
        }
      }
      if (errors.length > 0) {
        setInstallError(
          t("plugins.installFailed", { error: errors.join(" · ") }),
        );
      }
      await loadPlugins();
    } catch (e) {
      setInstallError(
        t("plugins.installFailed", {
          error: e instanceof Error ? e.message : String(e),
        }),
      );
    } finally {
      setInstalling(false);
    }
  };

  const openFolder = async () => {
    const dir = await pluginsDirPath();
    await mkdir(dir, { recursive: true });
    await revealItemInDir(dir);
  };

  const togglePlugin = (id: string, enabled: boolean) =>
    flash(async () => {
      const next = new Set(disabled);
      if (enabled) next.delete(id);
      else next.add(id);
      await update("disabledPlugins", [...next].join(","));
    });

  const confirmDelete = () =>
    flash(async () => {
      if (!pendingDelete) return;
      const dir = await appDataDir();
      await remove(await join(dir, "plugins", pendingDelete.folder), {
        recursive: true,
      });
      if (
        pendingDelete.kind === "lang" &&
        settings.locale.split("-")[0] === pendingDelete.locale.split("-")[0]
      ) {
        await update("locale", "es-MX");
      }
      if (
        pendingDelete.kind === "theme" &&
        settings.colorTheme === pendingDelete.id
      ) {
        await update("colorTheme", "");
      }
      setPendingDelete(null);
      await loadPlugins();
    });

  return (
    <div>
      <p className="mb-3 text-[12px] text-neutral-500">
        {t("plugins.desc")}
      </p>
      <div className="mb-3 flex items-center gap-2">
        <button
          type="button"
          onClick={install}
          disabled={installing}
          className="h-8 cursor-pointer rounded-lg border border-neutral-200 px-3 text-[13px] text-neutral-700 transition-colors hover:bg-neutral-100 disabled:opacity-50"
        >
          {installing ? t("general.picking") : t("plugins.install")}
        </button>
        <button
          type="button"
          onClick={openFolder}
          className="h-8 cursor-pointer rounded-lg px-3 text-[13px] text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-900"
        >
          {t("plugins.openFolder")}
        </button>
        {installError && (
          <p className="text-[12px] text-red-500">{installError}</p>
        )}
      </div>
      {entries.length === 0 ? (
        <p className="text-[13px] text-neutral-400">{t("plugins.empty")}</p>
      ) : (
        <div className="flex flex-col">
          {entries.map((p) => {
            const enabled = !disabled.has(p.id);
            return (
              <div
                key={p.id}
                className="flex items-center gap-3 border-b border-neutral-200 py-3 last:border-b-0"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-[13px] text-neutral-900">
                      {p.name}
                    </p>
                    <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] text-neutral-600">
                      {t(`plugin.type.${p.kind}`)}
                    </span>
                    {p.kind === "lang" && (
                      <span className="shrink-0 text-[11px] text-neutral-400">
                        {p.locale}
                      </span>
                    )}
                    {p.version && (
                      <span className="shrink-0 text-[11px] text-neutral-400">
                        v{p.version}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-neutral-400">
                    {p.folder}
                  </p>
                </div>
                <Toggle
                  checked={enabled}
                  onChange={(v) => togglePlugin(p.id, v)}
                  label={t(enabled ? "plugins.disable" : "plugins.enable", {
                    name: p.name,
                  })}
                />
                <button
                  type="button"
                  onClick={() => setPendingDelete(p)}
                  aria-label={t("plugins.delete", { name: p.name })}
                  className="shrink-0 cursor-pointer rounded-md px-2 py-1 text-[12px] text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-red-500"
                >
                  {t("common.delete")}
                </button>
              </div>
            );
          })}
        </div>
      )}
      {pendingDelete && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
          <p className="flex-1 text-[12px] text-amber-700">
            {t("plugins.confirmDelete", { name: pendingDelete.name })}
          </p>
          <button
            onClick={confirmDelete}
            className="cursor-pointer rounded-md bg-amber-600 px-2 py-1 text-[12px] text-paper"
          >
            {t("benefits.confirmDelete")}
          </button>
          <button
            onClick={() => setPendingDelete(null)}
            className="cursor-pointer rounded-md px-2 py-1 text-[12px] text-neutral-600 hover:bg-neutral-100"
          >
            {t("common.cancel")}
          </button>
        </div>
      )}
      <div className="pt-4">
        <SavedIndicator show={saved} />
      </div>
    </div>
  );
}

function SalarySection({ settings, saved, flash, update }: Ctx) {
  const t = useT();
  return (
    <div>
      <Row label={t("salary.currency")} description={t("salary.currencyDesc")}>
        <Select
          value={settings.currency}
          onChange={(v) => flash(() => update("currency", v))}
          options={CURRENCIES.map((c) => ({ value: c, label: c }))}
        />
      </Row>
      <Row label={t("salary.period")} description={t("salary.periodDesc")}>
        <Select
          value={settings.salaryPeriod}
          onChange={(v) =>
            flash(() => update("salaryPeriod", v as SalaryPeriod))
          }
          options={PERIODS.map((p) => ({ value: p, label: t(`periodName.${p}`) }))}
        />
      </Row>
      <SavedIndicator show={saved} />
    </div>
  );
}

function BenefitsSection({ saved, flash }: Omit<Ctx, "settings" | "update">) {
  const t = useT();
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
        {t("benefits.desc")}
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
              aria-label={t("create.removeItem", { name: b.name })}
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
          placeholder={t("benefits.addPlaceholder")}
          className="w-28 bg-transparent text-[13px] outline-none placeholder:text-neutral-400"
        />
      </div>
      {pendingDelete && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
          <p className="flex-1 text-[12px] text-amber-700">
            {t("benefits.inUse", { name: pendingDelete.name })}
          </p>
          <button
            onClick={confirmDelete}
            className="cursor-pointer rounded-md bg-amber-600 px-2 py-1 text-[12px] text-paper"
          >
            {t("benefits.confirmDelete")}
          </button>
          <button
            onClick={() => setPendingDelete(null)}
            className="cursor-pointer rounded-md px-2 py-1 text-[12px] text-neutral-600 hover:bg-neutral-100"
          >
            {t("common.cancel")}
          </button>
        </div>
      )}
      <div className="pt-4">
        <SavedIndicator show={saved} />
      </div>
    </div>
  );
}

function NotificationPermissionRow() {
  const t = useT();
  const [perm, setPerm] = useState<NotifyPermission | null>(null);
  useEffect(() => {
    void checkNotifyPermission().then(setPerm);
  }, []);
  const label =
    perm === "granted"
      ? t("notify.permGranted")
      : perm === "denied"
        ? t("notify.permDenied")
        : perm === "default"
          ? t("notify.permDefault")
          : t("notify.permUnsupported");
  const cls =
    perm === "granted"
      ? "text-emerald-600"
      : perm === "denied"
        ? "text-red-500"
        : "text-neutral-500";
  return (
    <Row label={t("notify.permission")} description={t("notify.permissionDesc")}>
      <span className={`text-[13px] ${cls}`}>{label}</span>
    </Row>
  );
}

function FollowUpTemplatesEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const t = useT();
  let templates: string[] = [];
  try {
    const arr = JSON.parse(value);
    if (Array.isArray(arr)) templates = arr.filter((x) => typeof x === "string");
  } catch { /* JSON inválido: se muestra como una sola plantilla */ }
  if (!templates.length && value.trim()) templates = [value];

  const setAt = (i: number, v: string) => {
    const next = [...templates];
    next[i] = v;
    onChange(JSON.stringify(next));
  };
  const removeAt = (i: number) => onChange(JSON.stringify(templates.filter((_, j) => j !== i)));
  const add = () => onChange(JSON.stringify([...templates, ""]));

  return (
    <div className="flex w-full flex-col gap-2">
      {templates.map((tpl, i) => (
        <div key={i} className="flex items-start gap-2">
          <textarea
            value={tpl}
            onChange={(e) => setAt(i, e.target.value)}
            rows={2}
            className="min-w-0 flex-1 rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-[12px] outline-none focus:border-neutral-400"
          />
          <button
            type="button"
            onClick={() => removeAt(i)}
            className="mt-1 cursor-pointer rounded-md px-2 py-1 text-[11px] text-neutral-400 hover:bg-neutral-100 hover:text-red-500"
          >
            {t("common.delete")}
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={add}
        className="w-fit cursor-pointer rounded-lg border border-neutral-200 px-3 py-1 text-[12px] text-neutral-600 hover:bg-neutral-100"
      >
        {t("followUp.addTemplate")}
      </button>
      <p className="text-[11px] text-neutral-400">{t("followUp.templateVars")}</p>
    </div>
  );
}

const FOLLOWUP_STATUS_CHOICES = ["applied", "interview", "technical_test", "offer"] as const;

function RemindersSection({ settings, saved, flash, update }: Ctx) {
  const t = useT();
  const reminderOptions = REMINDER_VALUES.map((v) => ({
    value: v,
    label: v === "0" ? t("reminder.off") : t("reminder.minutes", { n: v }),
  }));
  const activeStatuses = parseFollowUpStatuses(settings.followUpStatuses);
  const toggleStatus = (s: string) => {
    const next = activeStatuses.includes(s as never)
      ? activeStatuses.filter((x) => x !== s)
      : [...activeStatuses, s as (typeof activeStatuses)[number]];
    void flash(() =>
      update("followUpStatuses", next.length ? next.join(",") : settings.followUpStatuses),
    );
  };
  return (
    <div>
      <NotificationPermissionRow />
      <Row label={t("reminders.remind")} description={t("reminders.remindDesc")}>
        <Select
          value={settings.reminderMinutes}
          onChange={(v) =>
            flash(() =>
              update("reminderMinutes", v as Settings["reminderMinutes"]),
            )
          }
          options={reminderOptions}
        />
      </Row>
      <Row label={t("reminders.showTime")} description={t("reminders.showTimeDesc")}>
        <Toggle
          checked={settings.showEventTime}
          onChange={(v) => flash(() => update("showEventTime", v))}
          label={t("reminders.showTime")}
        />
      </Row>

      <h3 className="pb-1 pt-5 text-[13px] font-semibold text-neutral-800">
        {t("followUp.settingsTitle")}
      </h3>
      <Row label={t("followUp.enabled")} description={t("followUp.enabledDesc")}>
        <Toggle
          checked={settings.followUpEnabled}
          onChange={(v) => flash(() => update("followUpEnabled", v))}
          label={t("followUp.enabled")}
        />
      </Row>
      <Row label={t("followUp.days")} description={t("followUp.daysDesc")}>
        <input
          type="number"
          min={1}
          max={365}
          value={settings.followUpDays}
          onChange={(e) => {
            const v = e.target.value;
            if (/^\d*$/.test(v)) void flash(() => update("followUpDays", v || "7"));
          }}
          className="h-8 w-24 rounded-lg border border-neutral-200 bg-white px-2 text-[13px] outline-none focus:border-neutral-400"
        />
      </Row>
      <Row label={t("followUp.statuses")} description={t("followUp.statusesDesc")}>
        <div className="flex flex-wrap gap-1.5">
          {FOLLOWUP_STATUS_CHOICES.map((s) => {
            const on = activeStatuses.includes(s);
            return (
              <button
                key={s}
                type="button"
                onClick={() => toggleStatus(s)}
                className={`cursor-pointer rounded-full border px-2.5 py-1 text-[12px] transition-colors ${
                  on
                    ? "border-neutral-900 bg-neutral-900 text-white"
                    : "border-neutral-200 bg-white text-neutral-500 hover:bg-neutral-100"
                }`}
              >
                {t(`status.${s}`)}
              </button>
            );
          })}
        </div>
      </Row>
      <Row label={t("followUp.templates")} description={t("followUp.templatesDesc")}>
        <FollowUpTemplatesEditor
          value={settings.followUpTemplates}
          onChange={(v) => void flash(() => update("followUpTemplates", v))}
        />
      </Row>

      <h3 className="pb-1 pt-5 text-[13px] font-semibold text-neutral-800">
        {t("goal.settingsTitle")}
      </h3>
      <Row label={t("goal.weeklyGoal")} description={t("goal.weeklyGoalDesc")}>
        <input
          type="number"
          min={1}
          max={100}
          value={settings.weeklyGoal}
          onChange={(e) => {
            const v = e.target.value;
            if (/^\d*$/.test(v)) void flash(() => update("weeklyGoal", v || "5"));
          }}
          className="h-8 w-24 rounded-lg border border-neutral-200 bg-white px-2 text-[13px] outline-none focus:border-neutral-400"
        />
      </Row>
      <Row label={t("goal.notify")} description={t("goal.notifyDesc")}>
        <Toggle
          checked={settings.weeklyGoalNotify}
          onChange={(v) => flash(() => update("weeklyGoalNotify", v))}
          label={t("goal.notify")}
        />
      </Row>
      <SavedIndicator show={saved} />
    </div>
  );
}

function backupDescText(
  settings: Settings,
  t: ReturnType<typeof useT>,
): string {
  const parts: string[] = [t("backup.nowDesc")];
  if (settings.lastBackupAt) {
    parts.push(
      t("backup.lastAt", {
        date: new Date(settings.lastBackupAt).toLocaleString(),
      }),
    );
  }
  if (settings.backupDir) parts.push(t("backup.icsNote"));
  return parts.join(" ");
}

function DataSection({ settings, saved, flash, update }: Ctx) {
  const t = useT();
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
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [bookmarkletCopied, setBookmarkletCopied] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupMsg, setBackupMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [backupPassword, setBackupPassword] = useState("");
  const [pendingBackup, setPendingBackup] = useState<{
    path: string;
    raw: string;
    preview: BackupPreview;
  } | null>(null);
  const [restorePassword, setRestorePassword] = useState("");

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
      const rows = await listOpportunitiesForCsv();
      const headerKey: Record<(typeof CSV_COLUMNS)[number], Parameters<
        typeof t
      >[0]> = {
        id: "csvf.id",
        type: "csvf.type",
        company_name: "csvf.company",
        source_url: "csvf.url",
        location: "csvf.location",
        salary_amount: "csvf.salary",
        salary_currency: "csvf.currency",
        salary_period: "csvf.period",
        status: "csvf.status",
        applied_at: "csvf.applied",
        notes: "csvf.notes",
        client_name: "csvf.client",
        rate_type: "csvf.rateType",
        rate_amount: "csvf.rate",
        currency: "csvf.freelanceCurrency",
        estimated_hours: "csvf.hours",
        due_date: "csvf.due",
        payment_status: "csvf.payStatus",
      };
      await writeTextFile(
        path,
        opportunitiesToCsv(rows, CSV_COLUMNS.map((c) => t(headerKey[c]))),
      );
      await revealItemInDir(path);
    });

  const exportIcs = () =>
    flash(async () => {
      const path = await save({
        defaultPath: "woop-eventos.ics",
        filters: [{ name: "iCalendar", extensions: ["ics"] }],
      });
      if (!path) return;
      const rows = await listRawEvents();
      const reminder = parseInt(
        (await useSettingsStore.getState().settings?.reminderMinutes) ?? "30",
        10,
      );
      const icsEvents: IcsEventInput[] = rows.map((ev) => ({
        uid: ev.id,
        title: ev.title,
        startsAt: ev.starts_at,
        endsAt: ev.ends_at,
        location: ev.location,
        reminderMinutes: reminder,
        recurrenceRule: ev.recurrence_rule,
        exdates: ev.recurrence_exdates?.split(",").filter(Boolean) ?? [],
      }));
      await writeTextFile(path, buildICalendar(icsEvents));
      await revealItemInDir(path);
    });

  const onImportFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const summary = validateImport(parsed);
      if (!summary) {
        setImportError(t("data.importBadFormat"));
        return;
      }
      setImportError("");
      setPendingImport({ data: parsed as ExportPayload, summary });
    } catch {
      setImportError(t("data.importBadRead"));
    }
  };

  const runImport = () =>
    flash(async () => {
      if (!pendingImport) return;
      await importAllData(pendingImport.data);
      await Promise.all([refreshAll(), refreshSettings()]);
      setPendingImport(null);
    });

  const pickBackupDir = () =>
    flash(async () => {
      const dir = await openDialog({ directory: true, title: t("backup.pickDir") });
      if (typeof dir === "string") await update("backupDir", dir);
    });

  const backupNow = () =>
    flash(async () => {
      setBackupBusy(true);
      setBackupMsg(null);
      try {
        const encrypt = settings.backupEncrypt && backupPassword.length > 0;
        const r = await runBackup({
          encrypt,
          password: encrypt ? backupPassword : undefined,
          frequency: settings.backupFrequency,
        });
        setBackupMsg({ ok: true, text: t("backup.done", { file: r.file }) });
        setBackupPassword("");
        await refreshSettings();
      } catch (e) {
        setBackupMsg({ ok: false, text: String(e) });
      } finally {
        setBackupBusy(false);
      }
    });

  const pickBackupFile = () =>
    flash(async () => {
      const path = await openDialog({
        directory: false,
        multiple: false,
        filters: [
          { name: "woop backup", extensions: ["json", "enc"] },
          { name: "JSON", extensions: ["json"] },
        ],
      });
      if (typeof path !== "string") return;
      try {
        const { raw, preview } = await readBackupPreview(path);
        setPendingBackup({ path, raw, preview });
        setRestorePassword("");
        setImportError("");
      } catch {
        setImportError(t("data.importBadRead"));
      }
    });

  const confirmBackupRestore = () =>
    flash(async () => {
      if (!pendingBackup) return;
      try {
        const payload = await loadBackupPayload(
          pendingBackup.raw,
          pendingBackup.preview.encrypted ? restorePassword : undefined,
        );
        await importAllData(payload);
        await Promise.all([refreshAll(), refreshSettings()]);
        setPendingBackup(null);
      } catch (e) {
        setImportError(String(e));
      }
    });

  const deleteAll = () =>
    flash(async () => {
      await clearAllData();
      await Promise.all([refreshAll(), refreshSettings()]);
      setConfirmText("");
    });

  return (
    <div>
      <Row label={t("data.export")} description={t("data.exportDesc")}>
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
          <button
            onClick={exportIcs}
            className="cursor-pointer rounded-lg border border-neutral-200 px-3 py-1.5 text-[13px] hover:bg-neutral-100"
          >
            {t("data.exportIcs")}
          </button>
        </div>
      </Row>
      <Row label={t("data.import")} description={t("data.importDesc")}>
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
            {t("data.chooseFile")}
          </button>
          {importError && (
            <p className="text-[12px] text-red-500">{importError}</p>
          )}
          {pendingImport && (
            <div className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2">
              <p className="flex-1 text-[12px] text-neutral-600">
                {t("data.importSummary", {
                  opportunities: pendingImport.summary.opportunities,
                  benefits: pendingImport.summary.benefits,
                  events: pendingImport.summary.events,
                  settings: pendingImport.summary.settings,
                })}
              </p>
              {pendingImport.summary.attachments > 0 && (
                <p className="w-full text-[12px] text-amber-600">
                  {t("data.importAttachmentsNote", {
                    count: pendingImport.summary.attachments,
                  })}
                </p>
              )}
              <button
                onClick={runImport}
                className="cursor-pointer rounded-md bg-neutral-900 px-2 py-1 text-[12px] text-white"
              >
                {t("data.importConfirm")}
              </button>
              <button
                onClick={() => setPendingImport(null)}
                className="cursor-pointer rounded-md px-2 py-1 text-[12px] text-neutral-600 hover:bg-neutral-100"
              >
                {t("common.cancel")}
              </button>
            </div>
          )}
        </div>
      </Row>

      <Row label={t("data.importCsv")} description={t("data.importCsvDesc")}>
        {showCsvImport ? (
          <CsvImportPanel onDone={() => setShowCsvImport(false)} />
        ) : (
          <button
            onClick={() => setShowCsvImport(true)}
            className="w-fit cursor-pointer rounded-lg border border-neutral-200 px-3 py-1.5 text-[13px] hover:bg-neutral-100"
          >
            {t("data.importCsv")}
          </button>
        )}
      </Row>

      <Row label={t("data.deepLink")} description={t("data.deepLinkDesc")}>
        <div className="flex flex-col gap-2">
          <p className="text-[12px] text-neutral-500">{t("data.bookmarkletDesc")}</p>
          <a
            href={BOOKMARKLET}
            draggable={false}
            onClick={(e) => e.preventDefault()}
            className="inline-flex w-fit cursor-grab items-center rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-[13px] text-neutral-700 hover:bg-neutral-100 active:cursor-grabbing"
          >
            {t("data.bookmarklet")}
          </a>
          <button
            onClick={() => {
              void navigator.clipboard.writeText(BOOKMARKLET);
              setBookmarkletCopied(true);
              setTimeout(() => setBookmarkletCopied(false), 1500);
            }}
            className="w-fit cursor-pointer rounded-lg border border-neutral-200 px-3 py-1.5 text-[13px] hover:bg-neutral-100"
          >
            {bookmarkletCopied ? t("data.bookmarkletCopied") : t("data.bookmarkletCopy")}
          </button>
        </div>
      </Row>

      <h3 className="pb-1 pt-5 text-[13px] font-semibold text-neutral-800">
        {t("backup.title")}
      </h3>
      <Row label={t("backup.folder")} description={t("backup.folderDesc")}>
        <div className="flex items-center gap-2">
          <span className="max-w-56 truncate text-[12px] text-neutral-500">
            {settings.backupDir || t("backup.none")}
          </span>
          <button
            onClick={pickBackupDir}
            className="cursor-pointer rounded-lg border border-neutral-200 px-3 py-1.5 text-[13px] hover:bg-neutral-100"
          >
            {t("backup.choose")}
          </button>
        </div>
      </Row>
      <Row label={t("backup.frequency")} description={t("backup.frequencyDesc")}>
        <StyledSelect
          value={settings.backupFrequency}
          onChange={(v) =>
            flash(() => update("backupFrequency", v as Settings["backupFrequency"]))
          }
          options={[
            { value: "off", label: t("backup.freqOff") },
            { value: "onclose", label: t("backup.freqOnClose") },
            { value: "daily", label: t("backup.freqDaily") },
            { value: "weekly", label: t("backup.freqWeekly") },
          ]}
          className="w-40"
        />
      </Row>
      <Row label={t("backup.keep")} description={t("backup.keepDesc")}>
        <input
          type="number"
          min={1}
          max={100}
          value={settings.backupKeep}
          onChange={(e) => {
            const v = e.target.value;
            if (/^\d*$/.test(v)) void flash(() => update("backupKeep", v || "10"));
          }}
          className="h-8 w-24 rounded-lg border border-neutral-200 bg-white px-2 text-[13px] outline-none focus:border-neutral-400"
        />
      </Row>
      <Row label={t("backup.encrypt")} description={t("backup.encryptDesc")}>
        <Toggle
          checked={settings.backupEncrypt}
          onChange={(v) => flash(() => update("backupEncrypt", v))}
          label={t("backup.encrypt")}
        />
      </Row>
      <Row label={t("backup.now")} description={backupDescText(settings, t)}>
        <div className="flex flex-col gap-2">
          {settings.backupEncrypt && (
            <input
              type="password"
              value={backupPassword}
              onChange={(e) => setBackupPassword(e.target.value)}
              placeholder={t("backup.passwordPlaceholder")}
              className="h-8 w-56 rounded-lg border border-neutral-200 bg-white px-2 text-[13px] outline-none focus:border-neutral-400"
            />
          )}
          <button
            onClick={backupNow}
            disabled={backupBusy || !settings.backupDir}
            className="w-fit cursor-pointer rounded-lg bg-neutral-900 px-3 py-1.5 text-[13px] text-white hover:bg-neutral-700 disabled:opacity-40"
          >
            {backupBusy ? t("backup.running") : t("backup.now")}
          </button>
          {backupMsg && (
            <p className={`text-[12px] ${backupMsg.ok ? "text-green-600" : "text-red-500"}`}>
              {backupMsg.text}
            </p>
          )}
        </div>
      </Row>
      <Row label={t("backup.restore")} description={t("backup.restoreDesc")}>
        <div className="flex flex-col gap-2">
          <button
            onClick={pickBackupFile}
            className="w-fit cursor-pointer rounded-lg border border-neutral-200 px-3 py-1.5 text-[13px] hover:bg-neutral-100"
          >
            {t("backup.chooseFile")}
          </button>
          {pendingBackup && (
            <div className="flex flex-col gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2">
              <p className="text-[12px] text-neutral-600">
                {pendingBackup.preview.encrypted
                  ? t("backup.restoreEncrypted")
                  : t("backup.restoreSummary", {
                      opportunities: pendingBackup.preview.opportunities,
                      events: pendingBackup.preview.events,
                      contacts: pendingBackup.preview.contacts,
                      payments: pendingBackup.preview.payments,
                    })}
              </p>
              {pendingBackup.preview.encrypted && (
                <input
                  type="password"
                  value={restorePassword}
                  onChange={(e) => setRestorePassword(e.target.value)}
                  placeholder={t("backup.passwordPlaceholder")}
                  className="h-8 w-56 rounded-lg border border-neutral-200 bg-white px-2 text-[13px] outline-none focus:border-neutral-400"
                />
              )}
              <div className="flex items-center gap-2">
                <button
                  onClick={confirmBackupRestore}
                  disabled={pendingBackup.preview.encrypted && !restorePassword}
                  className="cursor-pointer rounded-md bg-neutral-900 px-2 py-1 text-[12px] text-white disabled:opacity-40"
                >
                  {t("data.importConfirm")}
                </button>
                <button
                  onClick={() => setPendingBackup(null)}
                  className="cursor-pointer rounded-md px-2 py-1 text-[12px] text-neutral-600 hover:bg-neutral-100"
                >
                  {t("common.cancel")}
                </button>
              </div>
            </div>
          )}
        </div>
      </Row>

      <TrashSection {...{ settings, saved, flash, update }} />

      <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4">
        <p className="text-[13px] font-medium text-red-500">
          {t("data.dangerZone")}
        </p>
        <p className="mt-1 text-[12px] text-neutral-500">
          {t("data.dangerDesc", { word: t("data.dangerWord") })}
        </p>
        <div className="mt-3 flex items-center gap-2">
          <input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder={t("data.dangerWord")}
            className="h-8 w-40 rounded-lg border border-red-200 bg-white px-2 text-[13px] outline-none focus:border-red-400"
          />
          <button
            disabled={confirmText !== t("data.dangerWord")}
            onClick={deleteAll}
            className="cursor-pointer rounded-lg bg-red-500 px-3 py-1.5 text-[13px] text-paper disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t("data.dangerButton")}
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

function ShortcutsSection({ settings, flash, update }: Ctx) {
  const t = useT();
  const rows: [string, string][] = [
    [t("shortcuts.search"), `${MOD} K`],
    [t("shortcuts.newOffer"), `${MOD} N`],
    [t("shortcuts.board"), `${MOD} B`],
    [t("shortcuts.stats"), `${MOD} I`],
    [t("shortcuts.settings"), `${MOD} ,`],
    [t("shortcuts.favorite"), `${MOD} D`],
    [t("shortcuts.duplicate"), `${MOD} ⇧ D`],
    [t("common.close"), "Esc"],
  ];
  return (
    <div className="flex flex-col gap-4">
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
      <div className="flex max-w-md items-center gap-3">
        <div className="flex-1">
          <p className="text-[13px] text-neutral-900">{t("shortcuts.quickCapture")}</p>
          <p className="mt-0.5 text-[12px] text-neutral-500">
            {t("shortcuts.quickCaptureDesc")}
          </p>
        </div>
        <input
          value={settings.quickCaptureShortcut}
          onChange={(e) =>
            void flash(() => update("quickCaptureShortcut", e.target.value))
          }
          placeholder="Ctrl+Shift+W"
          className="h-8 w-36 rounded-lg border border-neutral-200 bg-white px-2 text-[12px] outline-none focus:border-neutral-400"
        />
      </div>
    </div>
  );
}

function AboutSection() {
  const t = useT();
  const [version, setVersion] = useState("");
  const [dbPath, setDbPath] = useState("");

  useEffect(() => {
    getVersion().then(setVersion);
    appDataDir().then((dir) => setDbPath(`${dir}/${DB_FILE}`));
  }, []);

  return (
    <div className="flex flex-col gap-3 text-[13px]">
      <div className="flex items-center gap-2">
        <span className="w-40 text-neutral-500">{t("about.version")}</span>
        <span className="text-neutral-900">{version || "…"}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="w-40 text-neutral-500">{t("about.repo")}</span>
        <button
          onClick={() => openUrl(REPO_URL)}
          className="cursor-pointer text-blue-600 hover:text-blue-700 hover:underline"
        >
          GitHub
        </button>
      </div>
      <div className="flex items-center gap-2">
        <span className="w-40 shrink-0 text-neutral-500">{t("about.database")}</span>
        <span className="min-w-0 flex-1 truncate text-neutral-900">{dbPath}</span>
        <button
          onClick={() => dbPath && revealItemInDir(dbPath)}
          className="shrink-0 cursor-pointer rounded-lg border border-neutral-200 px-2.5 py-1 text-[12px] hover:bg-neutral-100"
        >
          {t("about.showInFolder")}
        </button>
      </div>
    </div>
  );
}

export default function SettingsDrawer() {
  const t = useT();
  const { view, close } = useDrawerStore();
  const open = view === "settings";
  const { settings, update, status, error } = useSettingsStore();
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
      title={t("settings.title")}
      className="h-[556px]"
    >
      <div className="flex h-full min-h-0 flex-col sm:flex-row">
        <nav
          aria-label={t("settings.navAria")}
          className="flex w-full shrink-0 gap-0.5 overflow-x-auto border-b border-neutral-100 p-2 sm:w-[200px] sm:flex-col sm:overflow-visible sm:border-b-0 sm:border-r"
        >
          {SECTIONS.map(({ id, icon: Icon }) => (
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
              {t(`section.${id}`)}
            </button>
          ))}
        </nav>
        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          {!ctx ? (
            <div className="flex flex-col gap-2">
              <p className="text-[13px] text-neutral-400">{t("settings.loading")}</p>
              {status === "error" && (
                <p className="text-[12px] text-red-500">
                  {t("settings.loadError", { error: error ?? "" })}
                </p>
              )}
            </div>
          ) : (
            <>
              {section === "general" && <GeneralSection {...ctx} />}
              {section === "appearance" && <AppearanceSection {...ctx} />}
              {section === "plugins" && <PluginsSection {...ctx} />}
              {section === "salary" && <SalarySection {...ctx} />}
              {section === "benefits" && <BenefitsSection {...ctx} />}
              {section === "reminders" && <RemindersSection {...ctx} />}
              {section === "data" && <DataSection {...ctx} />}
              {section === "shortcuts" && <ShortcutsSection {...ctx} />}
              {section === "about" && <AboutSection />}
            </>
          )}
        </div>
      </div>
    </Drawer>
  );
}

function TrashSection({ settings, flash, update }: Ctx) {
  const t = useT();
  const refreshAll = useOpportunitiesStore((s) => s.refresh);
  const [opps, setOpps] = useState<
    Awaited<ReturnType<typeof listTrashedOpportunities>>
  >([]);
  const [events, setEvents] = useState<
    Awaited<ReturnType<typeof listTrashedEvents>>
  >([]);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    const [o, e] = await Promise.all([
      listTrashedOpportunities(),
      listTrashedEvents(),
    ]);
    setOpps(o);
    setEvents(e);
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const restoreOpp = (id: string) =>
    flash(async () => {
      await restoreOpportunity(id);
      await Promise.all([reload(), refreshAll()]);
    });

  const purgeOpp = (id: string) =>
    flash(async () => {
      setBusy(true);
      try {
        await purgeOpportunity(id);
        await Promise.all([reload(), refreshAll()]);
      } finally {
        setBusy(false);
      }
    });

  const restoreEv = (id: string) =>
    flash(async () => {
      await restoreEvent(id);
      await Promise.all([reload(), refreshAll()]);
    });

  const purgeEv = (id: string) =>
    flash(async () => {
      setBusy(true);
      try {
        await purgeEvent(id);
        await Promise.all([reload(), refreshAll()]);
      } finally {
        setBusy(false);
      }
    });

  const emptyTrash = () =>
    flash(async () => {
      setBusy(true);
      try {
        await purgeExpiredTrash(0);
        await purgeExpiredEvents(0);
        await Promise.all([reload(), refreshAll()]);
      } finally {
        setBusy(false);
      }
    });

  const empty = opps.length === 0 && events.length === 0;
  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  return (
    <div className="mt-6 rounded-xl border border-neutral-200 p-4">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-medium text-neutral-900">
          {t("trash.title")}
        </p>
        {!empty && (
          <button
            disabled={busy}
            onClick={emptyTrash}
            className="cursor-pointer rounded-md px-2 py-1 text-[12px] text-red-500 hover:bg-red-50 disabled:opacity-40"
          >
            {t("trash.empty")}
          </button>
        )}
      </div>
      <Row label={t("trash.retention")} description={t("trash.retentionDesc")}>
        <input
          type="number"
          min={1}
          max={365}
          defaultValue={settings.trashDays}
          key={settings.trashDays}
          onBlur={(e) => {
            const v = e.target.value;
            if (v && v !== "") void update("trashDays", v);
          }}
          className="h-8 w-20 rounded-lg border border-neutral-200 bg-white px-2 text-[13px] outline-none focus:border-neutral-400"
        />
      </Row>
      {empty ? (
        <p className="mt-3 text-[12px] text-neutral-400">{t("trash.emptyState")}</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-1.5">
          {opps.map((o) => (
            <li
              key={o.id}
              className="flex items-center gap-2 rounded-lg bg-neutral-50 px-3 py-2 text-[13px]"
            >
              <span className="min-w-0 flex-1 truncate text-neutral-800">
                {o.company_name}
                <span className="ml-2 text-[11px] text-neutral-400">
                  {t(`type.${o.type === "job" ? "jobOffer" : "freelance"}`)} ·{" "}
                  {fmtDate(o.deleted_at)}
                </span>
              </span>
              <button
                onClick={() => void restoreOpp(o.id)}
                className="cursor-pointer rounded-md px-2 py-1 text-[12px] text-blue-600 hover:bg-blue-50"
              >
                {t("trash.restore")}
              </button>
              <button
                disabled={busy}
                onClick={() => void purgeOpp(o.id)}
                className="cursor-pointer rounded-md px-2 py-1 text-[12px] text-red-500 hover:bg-red-50 disabled:opacity-40"
              >
                {t("trash.deleteForever")}
              </button>
            </li>
          ))}
          {events.map((ev) => (
            <li
              key={ev.id}
              className="flex items-center gap-2 rounded-lg bg-neutral-50 px-3 py-2 text-[13px]"
            >
              <span className="min-w-0 flex-1 truncate text-neutral-800">
                {t("trash.event")}: {ev.title}
                <span className="ml-2 text-[11px] text-neutral-400">
                  {ev.company_name} · {fmtDate(ev.deleted_at)}
                </span>
              </span>
              <button
                onClick={() => void restoreEv(ev.id)}
                className="cursor-pointer rounded-md px-2 py-1 text-[12px] text-blue-600 hover:bg-blue-50"
              >
                {t("trash.restore")}
              </button>
              <button
                disabled={busy}
                onClick={() => void purgeEv(ev.id)}
                className="cursor-pointer rounded-md px-2 py-1 text-[12px] text-red-500 hover:bg-red-50 disabled:opacity-40"
              >
                {t("trash.deleteForever")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
