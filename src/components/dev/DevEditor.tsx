import { useState } from "react";
import { useDevStore } from "../../store/useDevStore";
import { useT } from "../../i18n/useT";
import CssTab from "./CssTab";
import LayoutTab from "./LayoutTab";
import WidgetsTab from "./WidgetsTab";

type Tab = "css" | "layout" | "widgets";

export default function DevEditor() {
  const t = useT();
  const toggle = useDevStore((s) => s.toggle);
  const [tab, setTab] = useState<Tab>("css");
  const tabs: { id: Tab; label: string }[] = [
    { id: "css", label: "CSS" },
    { id: "layout", label: "Layout" },
    { id: "widgets", label: "Widgets" },
  ];

  return (
    <section className="h-full flex-1 min-w-0 flex flex-col px-3 pb-20 pt-12 overflow-hidden">
      <div className="flex items-center gap-1 border-b border-neutral-200">
        <span className="mr-3 text-[13px] font-medium text-neutral-900">
          {t("dev.title")}
        </span>
        {tabs.map((tb) => (
          <button
            key={tb.id}
            onClick={() => setTab(tb.id)}
            className={`cursor-pointer px-3 py-2 text-[13px] border-b-2 -mb-px ${
              tab === tb.id
                ? "border-neutral-900 text-neutral-900 font-medium"
                : "border-transparent text-neutral-500 hover:text-neutral-800"
            }`}
          >
            {tb.label}
          </button>
        ))}
        <button
          onClick={toggle}
          className="ml-auto cursor-pointer rounded-lg px-3 py-1.5 text-[13px] text-neutral-500 hover:bg-neutral-100"
        >
          {t("dev.exit")}
        </button>
      </div>
      <div className="flex-1 min-h-0 pt-3">
        {tab === "css" && <CssTab />}
        {tab === "layout" && <LayoutTab />}
        {tab === "widgets" && <WidgetsTab />}
      </div>
    </section>
  );
}
