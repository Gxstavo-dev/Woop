import { describe, expect, it } from "vitest";
import {
  FINAL_STATUSES,
  OPPORTUNITY_STATUSES,
  PIPELINE_STATUSES,
  STATUS_ORDER,
  isFinalStatus,
  normalizeLegacyStatus,
  statusIndex,
  statusMeta,
} from "./status";

describe("pipeline de estados", () => {
  it("define los 8 estados en orden de pipeline", () => {
    expect(OPPORTUNITY_STATUSES.map((s) => s.id)).toEqual([
      "saved",
      "applied",
      "interview",
      "technical_test",
      "offer",
      "hired",
      "rejected",
      "withdrawn",
    ]);
  });

  it("marca hired, rejected y withdrawn como finales", () => {
    expect(FINAL_STATUSES).toEqual(["hired", "rejected", "withdrawn"]);
    for (const s of FINAL_STATUSES) expect(isFinalStatus(s)).toBe(true);
    for (const s of PIPELINE_STATUSES) expect(isFinalStatus(s.id)).toBe(false);
  });

  it("cada estado tiene metadatos completos", () => {
    for (const s of OPPORTUNITY_STATUSES) {
      expect(s.id).toBeTruthy();
      expect(s.colorVar).toMatch(/^--c-[a-z]+-[0-9]+$/);
      expect(typeof s.isFinal).toBe("boolean");
      expect(s.order).toBe(STATUS_ORDER.indexOf(s.id));
    }
  });

  it("statusMeta e statusIndex resuelven correctamente", () => {
    expect(statusMeta("applied").id).toBe("applied");
    expect(statusIndex("saved")).toBe(0);
    expect(statusIndex("withdrawn")).toBe(7);
  });

  it("statusMeta lanza con un estado desconocido", () => {
    // @ts-expect-error probando entrada inválida
    expect(() => statusMeta("pending")).toThrow();
  });
});

describe("normalizeLegacyStatus", () => {
  it("mapea pending → applied", () => {
    expect(normalizeLegacyStatus("pending")).toBe("applied");
  });
  it("conserva los estados válidos", () => {
    for (const s of STATUS_ORDER) {
      expect(normalizeLegacyStatus(s)).toBe(s);
    }
  });
  it("cae a saved con valores desconocidos", () => {
    expect(normalizeLegacyStatus("bogus")).toBe("saved");
    expect(normalizeLegacyStatus("")).toBe("saved");
    expect(normalizeLegacyStatus(undefined)).toBe("saved");
  });
});
