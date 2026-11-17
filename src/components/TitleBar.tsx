import { useSettingsStore } from "../store/useSettings";
import logo from "../assets/logo.svg";

export default function TitleBar() {
  const userName = useSettingsStore((s) => s.settings?.userName);

  return (
    <header
      data-tauri-drag-region
      className="fixed top-0 left-0 right-0 z-40 flex h-9 select-none items-center justify-between border-b border-neutral-100 bg-white px-4"
    >
      <span className="flex items-center gap-1.5">
        <img src={logo} alt="" className="h-3 w-auto" draggable={false} />
        <span className="text-[12px] font-medium text-neutral-400">woop</span>
      </span>
      <span className="text-[12px] text-neutral-500">
        {userName?.trim() ? userName : "woop"}
      </span>
    </header>
  );
}
