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

export default function App() {
  const initOpportunities = useOpportunitiesStore((s) => s.init);
  const initSettings = useSettingsStore((s) => s.init);

  useGlobalShortcuts();

  useEffect(() => {
    initOpportunities();
    initSettings();
  }, [initOpportunities, initSettings]);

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
