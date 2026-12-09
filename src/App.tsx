import { useEffect, useMemo, useRef } from "react";
import Content from "./components/Content";
import TitleBar from "./components/TitleBar";
import Nav from "./ui/Nav";
import CreateOfferDrawer from "./components/drawers/CreateOfferDrawer";
import OpportunityDetailDrawer from "./components/drawers/OpportunityDetailDrawer";
import SearchCommand from "./components/drawers/SearchCommand";
import OpportunitiesListDrawer from "./components/drawers/OpportunitiesListDrawer";
import KanbanDrawer from "./components/drawers/KanbanDrawer";
import SettingsDrawer from "./components/drawers/SettingsDrawer";
import StatsDrawer from "./components/drawers/StatsDrawer";
import CompareDrawer from "./components/drawers/CompareDrawer";
import PaymentsDrawer from "./components/drawers/PaymentsDrawer";
import TrashDrawer from "./components/drawers/TrashDrawer";
import ToastHost from "./components/ToastHost";
import UpdateDialog from "./components/UpdateDialog";
import { useUpdateStore } from "./lib/updater";
import { useOpportunitiesStore } from "./store/useOpportunities";
import { useSettingsStore } from "./store/useSettings";
import { useGlobalShortcuts } from "./store/useGlobalShortcuts";
import { useDesktopIntegrations } from "./lib/desktop";
import { initDeepLinks } from "./lib/deepLinks";
import { accentScale } from "./utils/color";
import {
  fontCss,
  themeMap,
  usePlugins,
  type ThemePlugin,
} from "./plugins";

const ACCENT_KEYS = ["50", "100", "200", "600", "700", "800", "900"] as const;
const THEME_STYLE_ID = "woop-plugin-theme";
const CSS_STYLE_ID = "woop-plugin-css";

function decls(vars: Record<string, string>): string {
  return Object.entries(vars)
    .map(([k, v]) => `${k}:${v};`)
    .join("");
}

function applyThemePlugin(theme: ThemePlugin | undefined) {
  let el = document.getElementById(THEME_STYLE_ID) as HTMLStyleElement | null;
  if (!theme) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement("style");
    el.id = THEME_STYLE_ID;
    document.head.appendChild(el);
  }
  el.textContent = `:root{${decls(theme.vars)}}.dark{${decls(theme.vars)}${decls(theme.dark)}}\n${theme.css ?? ""}`;
}

export default function App() {
  const initOpportunities = useOpportunitiesStore((s) => s.init);
  const initSettings = useSettingsStore((s) => s.init);
  const theme = useSettingsStore((s) => s.settings?.theme);
  const accent = useSettingsStore((s) => s.settings?.accentColor);
  const colorTheme = useSettingsStore((s) => s.settings?.colorTheme);
  const disabledPlugins = useSettingsStore((s) => s.settings?.disabledPlugins);
  const loadPlugins = usePlugins((s) => s.load);
  const pluginEntries = usePlugins((s) => s.entries);
  const themes = useMemo(
    () => themeMap(pluginEntries, disabledPlugins),
    [pluginEntries, disabledPlugins],
  );
  const pluginFontCss = useMemo(
    () => fontCss(pluginEntries, disabledPlugins),
    [pluginEntries, disabledPlugins],
  );
  const settingsReady = useSettingsStore((s) => s.settings !== null);
  const autoUpdate = useSettingsStore((s) => s.settings?.autoUpdate !== false);
  const checkOnStart = useUpdateStore((s) => s.checkOnStart);
  const updateChecked = useRef(false);

  useGlobalShortcuts();
  useDesktopIntegrations();

  // Única conexión de red automática de la app: comprobar actualizaciones.
  useEffect(() => {
    if (!settingsReady || updateChecked.current) return;
    updateChecked.current = true;
    if (autoUpdate) void checkOnStart();
  }, [settingsReady, autoUpdate, checkOnStart]);

  useEffect(() => {
    initDeepLinks();
  }, []);

  useEffect(() => {
    initOpportunities();
    initSettings();
    loadPlugins();
  }, [initOpportunities, initSettings, loadPlugins]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark =
        theme === "dark" || (theme !== "light" && mq.matches);
      document.documentElement.classList.toggle("dark", dark);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (!accent) {
      for (const k of ACCENT_KEYS) root.style.removeProperty(`--c-blue-${k}`);
      return;
    }
    const scale = accentScale(accent);
    for (const k of ACCENT_KEYS) {
      root.style.setProperty(`--c-blue-${k}`, scale[k]);
    }
  }, [accent]);

  useEffect(() => {
    applyThemePlugin(colorTheme ? themes[colorTheme] : undefined);
    return () => {
      if (!colorTheme) document.getElementById(THEME_STYLE_ID)?.remove();
    };
  }, [colorTheme, themes]);

  useEffect(() => {
    // CSS de fuentes de plugins al final del <head>.
    const css = pluginFontCss;
    let el = document.getElementById(CSS_STYLE_ID) as HTMLStyleElement | null;
    if (!css.trim()) {
      el?.remove();
      return;
    }
    if (!el) {
      el = document.createElement("style");
      el.id = CSS_STYLE_ID;
    }
    el.textContent = css;
    document.head.appendChild(el);
  }, [pluginFontCss]);

  return (
    <main className="w-full h-dvh flex relative overflow-hidden">
      <TitleBar />
      <Content />
      <Nav />
      <CreateOfferDrawer />
      <OpportunityDetailDrawer />
      <SearchCommand />
      <OpportunitiesListDrawer />
      <KanbanDrawer />
      <StatsDrawer />
      <CompareDrawer />
      <PaymentsDrawer />
      <TrashDrawer />
      <SettingsDrawer />
      <ToastHost />
      <UpdateDialog />
    </main>
  );
}
