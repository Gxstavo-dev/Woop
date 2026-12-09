import { describe, expect, it } from "vitest";
import { packForLocale, pickTranslation } from "./resolve";

describe("packForLocale", () => {
  const packs = {
    fr: { "nav.search": "Rechercher" },
    "pt-BR": { "nav.search": "Pesquisar" },
    "pt-PT": { "nav.search": "Procurar" },
  };

  it("encuentra el locale exacto", () => {
    expect(packForLocale(packs, "fr")?.["nav.search"]).toBe("Rechercher");
    expect(packForLocale(packs, "pt-BR")?.["nav.search"]).toBe("Pesquisar");
  });

  it("ignora mayúsculas y guiones bajos", () => {
    expect(packForLocale(packs, "FR")?.["nav.search"]).toBe("Rechercher");
    expect(packForLocale(packs, "pt-br")?.["nav.search"]).toBe("Pesquisar");
    expect(packForLocale(packs, "pt_br")?.["nav.search"]).toBe("Pesquisar");
  });

  it("prefiere el match exacto sobre el prefijo", () => {
    expect(packForLocale(packs, "pt-PT")?.["nav.search"]).toBe("Procurar");
  });

  it("cae al prefijo cuando no hay coincidencia exacta", () => {
    expect(packForLocale(packs, "fr-CA")?.["nav.search"]).toBe("Rechercher");
  });

  it("devuelve undefined sin locale o sin pack", () => {
    expect(packForLocale(packs, undefined)).toBeUndefined();
    expect(packForLocale(packs, "")).toBeUndefined();
    expect(packForLocale(packs, "de")).toBeUndefined();
  });
});

describe("pickTranslation", () => {
  const base = {
    "nav.search": "Buscar",
    "common.save": "Guardar",
  };

  it("usa el pack cuando la clave existe", () => {
    expect(
      pickTranslation({ "nav.search": "Rechercher" }, base, "nav.search"),
    ).toBe("Rechercher");
  });

  it("cae a la base si la clave falta", () => {
    expect(pickTranslation({ "nav.search": "Rechercher" }, base, "common.save")).toBe(
      "Guardar",
    );
  });

  it("cae a la base si la traducción está vacía o en blanco", () => {
    expect(pickTranslation({ "nav.search": "" }, base, "nav.search")).toBe(
      "Buscar",
    );
    expect(pickTranslation({ "nav.search": "   " }, base, "nav.search")).toBe(
      "Buscar",
    );
  });

  it("cae a la base si no hay pack", () => {
    expect(pickTranslation(undefined, base, "nav.search")).toBe("Buscar");
  });

  it("devuelve la clave si tampoco existe en la base", () => {
    expect(pickTranslation(undefined, base, "missing.key")).toBe("missing.key");
  });
});
