import { useEffect } from "react";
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
import { useGlobalShortcuts } from "./store/useGlobalShortcuts";
import { accentScale } from "./utils/color";

const ACCENT_KEYS = ["50", "100", "200", "600", "700", "800", "900"] as const;

function BackgroundLayer() {
  const image = useSettingsStore((s) => s.settings?.backgroundImage);
  const opacity = useSettingsStore((s) => s.settings?.backgroundOpacity ?? 100);
  const blur = useSettingsStore((s) => s.settings?.backgroundBlur ?? 0);
  if (!image) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div
        className="absolute -inset-16 bg-cover bg-center"
        style={{
          backgroundImage: `url(${image})`,
          opacity: opacity / 100,
          filter: blur > 0 ? `blur(${blur}px)` : undefined,
        }}
      />
    </div>
  );
}

export default function App() {
  const initOpportunities = useOpportunitiesStore((s) => s.init);
  const initSettings = useSettingsStore((s) => s.init);
  const theme = useSettingsStore((s) => s.settings?.theme);
  const accent = useSettingsStore((s) => s.settings?.accentColor);

  useGlobalShortcuts();

  useEffect(() => {
    initOpportunities();
    initSettings();
  }, [initOpportunities, initSettings]);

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

  return (
    <main className="w-full h-dvh flex relative overflow-hidden">
      <BackgroundLayer />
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
