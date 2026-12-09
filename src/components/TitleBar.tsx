import { useLocale } from "../i18n/useT";

export default function TitleBar() {
  const locale = useLocale();
  const date = new Date().toLocaleDateString(locale, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <header
      data-tauri-drag-region
      className="relative z-40 flex h-9 shrink-0 select-none items-center justify-between border-b border-line bg-app px-4"
    >
      <span
        data-tauri-drag-region
        className="mono-label capitalize !text-neutral-400"
      >
        {date}
      </span>
      <span data-tauri-drag-region className="mono-label !text-neutral-300">
        ⌘K
      </span>
    </header>
  );
}
