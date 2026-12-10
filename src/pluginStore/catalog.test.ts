import { describe, expect, it } from "vitest";
import { storePlugins } from "./catalog";

describe("storePlugins", () => {
  it("carga un catálogo válido y sin ids duplicados", () => {
    expect(storePlugins.length).toBeGreaterThan(0);
    const ids = new Set(storePlugins.map((plugin) => plugin.id));
    expect(ids.size).toBe(storePlugins.length);
    expect(ids.has("woop-lang-ja")).toBe(true);
    expect(ids.has("woop-theme-forest")).toBe(true);
    expect(ids.has("woop-snippets-tech")).toBe(true);
    expect(ids.has("woop-templates-dev")).toBe(true);

    for (const plugin of storePlugins) {
      const manifest = JSON.parse(plugin.files["manifest.json"]) as {
        id: string;
        type: string;
        file: string;
      };
      expect(manifest.id).toBe(plugin.id);
      expect(manifest.type).toBe(plugin.kind);
      expect(typeof plugin.files[manifest.file]).toBe("string");
    }
  });
});
