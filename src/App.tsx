import AsidePanel from "./components/AsidePanel";
import Content from "./components/Content";
import Drawner from "./components/Drawner";

export default function App() {
  return (
    <main className="w-full h-screen flex  relative">
      <AsidePanel />
      <Content />
      <Drawner />
    </main>
  );
}
