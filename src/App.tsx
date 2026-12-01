import { useEffect, useMemo } from "react";
import Content from "./components/Content";
import TitleBar from "./components/TitleBar";
import Nav from "./ui/Nav";
import CreateOfferDrawer from "./components/drawers/CreateOfferDrawer";
import OpportunityDetailDrawer from "./components/drawers/OpportunityDetailDrawer";
import SearchCommand from "./components/drawers/SearchCommand";
import OpportunitiesListDrawer from "./components/drawers/OpportunitiesListDrawer";
import SettingsDrawer from "./components/drawers/SettingsDrawer";
import { useOpportunitiesStore } from "./store/useOpportunities";
import { useSettingsStore } from "./store/useSettings";
import { useDevStore } from "./store/useDevStore";
import { useGlobalShortcuts } from "./store/useGlobalShortcuts";
import { accentScale } from "./utils/color";
import {
  effectiveCss,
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
  const userCss = useSettingsStore((s) => s.settings?.userCss);
  const cssDraft = useDevStore((s) => s.cssDraft);
  const disabledPlugins = useSettingsStore((s) => s.settings?.disabledPlugins);
  const loadPlugins = usePlugins((s) => s.load);
  const pluginEntries = usePlugins((s) => s.entries);
  const themes = useMemo(
    () => themeMap(pluginEntries, disabledPlugins),
    [pluginEntries, disabledPlugins],
  );
  const pluginCss = useMemo(
    () => effectiveCss(pluginEntries, disabledPlugins),
    [pluginEntries, disabledPlugins],
  );
  const pluginFontCss = useMemo(
    () => fontCss(pluginEntries, disabledPlugins),
    [pluginEntries, disabledPlugins],
  );

  useGlobalShortcuts();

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
    // CSS de plugins, fuentes y CSS del usuario al final: máxima prioridad.
    // cssDraft es el borrador del editor dev (preview en vivo, sin guardar).
    const css = `${pluginCss}\n${pluginFontCss}\n${cssDraft ?? userCss ?? ""}`;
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
  }, [pluginCss, pluginFontCss, userCss, cssDraft]);

  return (
    <main className="w-full h-dvh flex relative overflow-hidden">
      <TitleBar />
      <Content />
      <Nav />
      <CreateOfferDrawer />
      <OpportunityDetailDrawer />
      <SearchCommand />
      <OpportunitiesListDrawer />
      <SettingsDrawer />
    </main>
  );
}
