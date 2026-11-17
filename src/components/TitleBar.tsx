import { useSettingsStore } from "../store/useSettings";

export default function TitleBar() {
  const userName = useSettingsStore((s) => s.settings?.userName);
  const avatar = useSettingsStore((s) => s.settings?.avatar);

  return (
    <header
      data-tauri-drag-region
      className="fixed top-0 left-0 right-0 z-40 flex h-9 select-none items-center justify-between border-b border-neutral-100 bg-white px-4"
    >
      <span className="flex items-center gap-1.5 text-neutral-400 dark:text-neutral-500">
        <svg
          width="11"
          height="9"
          viewBox="0 0 11 9"
          fill="none"
          className="h-3 w-auto"
          aria-hidden="true"
        >
          <path
            d="M2 0L9 0C10.105 0 7 2.895 7 4L11 2L11 7C11 8.105 10.105 9 9 9L9 9L2 9C0.895 9 4 8 4 6L0 7L0 2C0 0.895 0.895 0 2 0L2 0Z"
            fill="currentColor"
          />
        </svg>
        <span className="text-[12px] font-medium">woop</span>
      </span>
      <span className="flex items-center gap-2">
        {avatar?.trim() ? (
          avatar.startsWith("data:image") ? (
            <img
              src={avatar}
              alt=""
              className="h-6 w-6 rounded-full object-cover"
            />
          ) : (
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-neutral-100 text-[13px]">
              {avatar}
            </span>
          )
        ) : (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-neutral-200 text-[10px] font-medium text-neutral-600">
            {(userName?.trim() || "W").slice(0, 1).toUpperCase()}
          </span>
        )}
        <span className="text-[12px] text-neutral-500">
          {userName?.trim() ? userName : "woop"}
        </span>
      </span>
    </header>
  );
}
