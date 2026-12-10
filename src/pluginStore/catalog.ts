import { join } from "@tauri-apps/api/path";
import { mkdir, writeTextFile } from "@tauri-apps/plugin-fs";
import { pluginsDirPath } from "../plugins";

export type StorePluginKind =
  | "lang"
  | "theme"
  | "snippets"
  | "font"
  | "template";

export interface StorePlugin {
  id: string;
  name: string;
  kind: StorePluginKind;
  version?: string;
  locale?: string;
  folder: string;
  files: Record<string, string>;
}

const KIND_ORDER: StorePluginKind[] = [
  "lang",
  "theme",
  "template",
  "snippets",
  "font",
];

const manifests = import.meta.glob("../../examples/plugins/*/manifest.json", {
  eager: true,
  query: "?raw",
  import: "default",
}) as Record<string, string>;

const files = import.meta.glob("../../examples/plugins/*/*.json", {
  eager: true,
  query: "?raw",
  import: "default",
}) as Record<string, string>;

function folderOf(path: string): string {
  const parts = path.split("/");
  return parts[parts.length - 2] ?? "";
}

function isKind(value: unknown): value is StorePluginKind {
  return KIND_ORDER.includes(value as StorePluginKind);
}

function buildCatalog(): StorePlugin[] {
  const out: StorePlugin[] = [];
  const seen = new Set<string>();

  for (const [manifestPath, manifestRaw] of Object.entries(manifests)) {
    const folder = folderOf(manifestPath);
    if (!folder) continue;
    let manifest: Record<string, unknown>;
    try {
      manifest = JSON.parse(manifestRaw) as Record<string, unknown>;
    } catch {
      continue;
    }
    const kind = manifest.type;
    const file = manifest.file;
    if (!isKind(kind) || typeof file !== "string") continue;
    const id =
      typeof manifest.id === "string" && manifest.id.trim()
        ? manifest.id.trim()
        : folder;
    if (seen.has(id)) continue;
    const dataPath = `../../examples/plugins/${folder}/${file}`;
    const dataRaw = files[dataPath];
    if (typeof dataRaw !== "string") continue;

    out.push({
      id,
      name:
        typeof manifest.name === "string" && manifest.name.trim()
          ? manifest.name.trim()
          : id,
      kind,
      version:
        typeof manifest.version === "string" ? manifest.version : undefined,
      locale:
        typeof manifest.locale === "string" ? manifest.locale : undefined,
      folder,
      files: {
        "manifest.json": manifestRaw,
        [file]: dataRaw,
      },
    });
    seen.add(id);
  }

  return out.sort((a, b) => {
    const byKind = KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind);
    if (byKind !== 0) return byKind;
    if (a.kind === "lang" && b.kind === "lang") {
      return (a.locale ?? "").localeCompare(b.locale ?? "");
    }
    return a.name.localeCompare(b.name);
  });
}

export const storePlugins = buildCatalog();

/** Instala un plugin del catálogo en <appData>/plugins/<id>. */
export async function installStorePlugin(plugin: StorePlugin): Promise<void> {
  const root = await pluginsDirPath();
  const folder = plugin.id.replace(/[^a-zA-Z0-9_-]/g, "-") || "plugin";
  const dir = await join(root, folder);
  await mkdir(dir, { recursive: true });
  for (const [name, contents] of Object.entries(plugin.files)) {
    await writeTextFile(await join(dir, name), contents);
  }
}
