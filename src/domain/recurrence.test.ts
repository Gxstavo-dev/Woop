import { describe, expect, it } from "vitest";
import {
  buildRecurrenceRule,
  expandOccurrences,
  nextOccurrence,
  parseRecurrenceRule,
} from "./recurrence";

const ev = (over: Partial<Parameters<typeof expandOccurrences>[0]> = {}) => ({
  starts_at: "2026-01-05T10:00:00.000Z", // lunes
  ends_at: "2026-01-05T11:00:00.000Z",
  ...over,
});

describe("parseRecurrenceRule", () => {
  it("devuelve null sin regla o con FREQ inválido", () => {
    expect(parseRecurrenceRule(null)).toBeNull();
    expect(parseRecurrenceRule("")).toBeNull();
    expect(parseRecurrenceRule("FREQ=HOURLY")).toBeNull();
    expect(parseRecurrenceRule("hola")).toBeNull();
  });

  it("parsea FREQ, INTERVAL, UNTIL y COUNT", () => {
    const r = parseRecurrenceRule("FREQ=WEEKLY;INTERVAL=2;COUNT=4;UNTIL=20261231T235959Z");
    expect(r).toEqual({
      freq: "WEEKLY",
      interval: 2,
      until: new Date(Date.UTC(2026, 11, 31, 23, 59, 59)),
      count: 4,
    });
  });

  it("tolera minúsculas y espacios", () => {
    const r = parseRecurrenceRule(" freq=daily ; interval=3 ");
    expect(r?.freq).toBe("DAILY");
    expect(r?.interval).toBe(3);
  });
});

describe("buildRecurrenceRule / toIcalUtc", () => {
  it("serializa y parsea en round-trip", () => {
    const rule = {
      freq: "MONTHLY" as const,
      interval: 1,
      until: new Date(Date.UTC(2027, 0, 31, 23, 59, 59)),
      count: null,
    };
    const text = buildRecurrenceRule(rule);
    expect(text).toBe("FREQ=MONTHLY;UNTIL=20270131T235959Z");
    expect(parseRecurrenceRule(text)).toEqual(rule);
  });

  it("omite INTERVAL=1 y campos vacíos", () => {
    expect(
      buildRecurrenceRule({ freq: "DAILY", interval: 1, until: null, count: 10 }),
    ).toBe("FREQ=DAILY;COUNT=10");
  });
});

describe("expandOccurrences", () => {
  const jan = (d: number) => new Date(Date.UTC(2026, 0, d));

  it("evento simple: 0 o 1 ocurrencia según rango", () => {
    const e = ev();
    expect(expandOccurrences(e, jan(1), jan(31))).toHaveLength(1);
    expect(expandOccurrences(e, jan(6), jan(31))).toHaveLength(0);
  });

  it("semanal repite cada 7 días y respeta INTERVAL", () => {
    const weekly = ev({ recurrence_rule: "FREQ=WEEKLY" });
    const occs = expandOccurrences(weekly, jan(1), jan(31));
    expect(occs.map((o) => o.starts_at.slice(0, 10))).toEqual([
      "2026-01-05",
      "2026-01-12",
      "2026-01-19",
      "2026-01-26",
    ]);
    const biweekly = ev({ recurrence_rule: "FREQ=WEEKLY;INTERVAL=2" });
    expect(expandOccurrences(biweekly, jan(1), jan(31))).toHaveLength(2);
  });

  it("diario con COUNT corta la serie", () => {
    const daily = ev({ recurrence_rule: "FREQ=DAILY;COUNT=3" });
    const occs = expandOccurrences(daily, jan(1), jan(31));
    expect(occs).toHaveLength(3);
    expect(occs[2].starts_at.slice(0, 10)).toBe("2026-01-07");
  });

  it("UNTIL excluye ocurrencias posteriores", () => {
    const r = ev({
      recurrence_rule: "FREQ=DAILY;UNTIL=20260107T000000Z",
    });
    const occs = expandOccurrences(r, jan(1), jan(31));
    // 5, 6 y 7 de enero (UNTIL 07T00:00 incluye solo hasta medianoche del 7 →
    // la ocurrencia de las 10:00 del 7 queda fuera)
    expect(occs.map((o) => o.starts_at.slice(0, 10))).toEqual([
      "2026-01-05",
      "2026-01-06",
    ]);
  });

  it("exdates elimina ocurrencias concretas", () => {
    const r = ev({
      recurrence_rule: "FREQ=WEEKLY",
      recurrence_exdates: "2026-01-12T10:00:00.000Z",
    });
    const occs = expandOccurrences(r, jan(1), jan(31));
    expect(occs.map((o) => o.starts_at.slice(0, 10))).toEqual([
      "2026-01-05",
      "2026-01-19",
      "2026-01-26",
    ]);
  });

  it("mensual clampa el día a fin de mes (31 → 28)", () => {
    const monthly = ev({
      starts_at: "2026-01-31T09:00:00.000Z",
      ends_at: null,
      recurrence_rule: "FREQ=MONTHLY",
    });
    const occs = expandOccurrences(monthly, jan(1), new Date(Date.UTC(2026, 3, 30)));
    expect(occs.map((o) => o.starts_at.slice(0, 10))).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
    ]);
  });

  it("conserva la duración en ends_at de cada ocurrencia", () => {
    const weekly = ev({ recurrence_rule: "FREQ=WEEKLY" });
    const occs = expandOccurrences(weekly, jan(1), jan(31));
    for (const o of occs) {
      expect(o.ends_at).toBe(
        new Date(new Date(o.starts_at).getTime() + 3600_000).toISOString(),
      );
    }
  });
});

describe("nextOccurrence", () => {
  it("devuelve la siguiente ocurrencia futura", () => {
    const weekly = ev({ recurrence_rule: "FREQ=WEEKLY" });
    const next = nextOccurrence(weekly, new Date(Date.UTC(2026, 0, 13)));
    expect(next?.starts_at.slice(0, 10)).toBe("2026-01-19");
  });

  it("null cuando COUNT ya se agotó", () => {
    const done = ev({ recurrence_rule: "FREQ=DAILY;COUNT=2" });
    expect(nextOccurrence(done, new Date(Date.UTC(2026, 5, 1)))).toBeNull();
  });
});
