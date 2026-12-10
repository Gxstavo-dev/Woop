import { useMemo, useState } from "react";
import {
  Check,
  Download,
  FileText,
  Languages,
  LayoutTemplate,
  Palette,
  Type,
  type LucideIcon,
} from "lucide-react";
import View from "../../ui/View";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useT } from "../../i18n/useT";
import { usePlugins } from "../../plugins";
import type { TranslationKey } from "../../i18n/translations";
import {
  installStorePlugin,
  storePlugins,
  type StorePlugin,
  type StorePluginKind,
} from "../../pluginStore/catalog";

const KIND_ICON: Record<StorePluginKind, LucideIcon> = {
  lang: Languages,
  theme: Palette,
  template: LayoutTemplate,
  snippets: FileText,
  font: Type,
};

const KIND_ORDER: StorePluginKind[] = [
  "lang",
  "theme",
  "template",
  "snippets",
  "font",
];

export default function PluginStoreDrawer() {
  const t = useT();
  const close = useDrawerStore((s) => s.close);
  const entries = usePlugins((s) => s.entries);
  const loadPlugins = usePlugins((s) => s.load);
  const [installing, setInstalling] = useState<string | null>(null);
  const [error, setError] = useState("");

  const installed = useMemo(
    () => new Set(entries.map((entry) => entry.id)),
    [entries],
  );
  const installedCount = storePlugins.filter((plugin) =>
    installed.has(plugin.id),
  ).length;

  const groups = useMemo(() => {
    const map = new Map<StorePluginKind, StorePlugin[]>();
    for (const plugin of storePlugins) {
      const list = map.get(plugin.kind) ?? [];
      list.push(plugin);
      map.set(plugin.kind, list);
    }
    return KIND_ORDER.filter((kind) => map.has(kind)).map((kind) => ({
      kind,
      plugins: map.get(kind)!,
    }));
  }, []);

  const install = async (plugin: StorePlugin) => {
    if (installing || installed.has(plugin.id)) return;
    setInstalling(plugin.id);
    setError("");
    try {
      await installStorePlugin(plugin);
      await loadPlugins();
    } catch (e) {
      setError(
        t("plugins.installFailed", {
          error: e instanceof Error ? e.message : String(e),
        }),
      );
    } finally {
      setInstalling(null);
    }
  };

  return (
    <View title={t("right.store")} onClose={close} bodyClassName="p-6">
      <div className="flex w-full max-w-[980px] flex-col gap-7">
        <div className="flex flex-col gap-1">
          <p className="text-[13px] text-neutral-600">{t("plugins.desc")}</p>
          <p className="text-[10.5px] uppercase tracking-[0.14em] text-neutral-400">
            {storePlugins.length} plugins · {installedCount} {t("store.installed")}
          </p>
        </div>

        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-500">
            {error}
          </p>
        )}

        {groups.map(({ kind, plugins }) => {
          const Icon = KIND_ICON[kind];
          return (
            <section key={kind} className="flex flex-col gap-3">
              <div className="flex items-center gap-2 border-b border-line pb-2">
                <Icon size={13} strokeWidth={1.9} className="text-neutral-400" />
                <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-neutral-500">
                  {t(`plugin.type.${kind}` as TranslationKey)}
                </h2>
                <span className="text-[10.5px] text-neutral-400">
                  {plugins.length}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {plugins.map((plugin) => {
                  const isInstalled = installed.has(plugin.id);
                  const isInstalling = installing === plugin.id;
                  return (
                    <article
                      key={plugin.id}
                      className="flex min-h-[142px] flex-col gap-3 rounded-xl border border-line bg-surface p-4"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-500">
                          <Icon size={14} strokeWidth={1.9} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium text-neutral-900">
                            {plugin.name}
                          </p>
                          <p className="mt-0.5 truncate text-[10.5px] text-neutral-400">
                            {plugin.version ? `v${plugin.version}` : plugin.folder}
                            {plugin.locale ? ` · ${plugin.locale}` : ""}
                          </p>
                        </div>
                      </div>
                      <div className="mt-auto flex items-center justify-between gap-2">
                        <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] text-neutral-500">
                          {t(`plugin.type.${plugin.kind}` as TranslationKey)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void install(plugin)}
                          disabled={isInstalled || isInstalling}
                          className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-[11px] transition-colors ${
                            isInstalled
                              ? "cursor-default border-line text-neutral-400"
                              : "border-neutral-200 text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
                          }`}
                        >
                          {isInstalled ? (
                            <Check size={12} strokeWidth={2} />
                          ) : (
                            <Download size={12} strokeWidth={2} />
                          )}
                          {isInstalling
                            ? t("common.loading")
                            : isInstalled
                              ? t("store.installed")
                              : t("store.install")}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </View>
  );
}
