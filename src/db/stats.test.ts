import { describe, expect, it } from "vitest";
import {
  computeStats,
  median,
  monthlyFactor,
  toMonthly,
  type StatsResult,
} from "./stats";

const opp = (over: Partial<Parameters<typeof computeStats>[0][number]>) => ({
  id: "o1",
  type: "job" as const,
  status: "applied" as const,
  source_url: null,
  salary_amount: null,
  salary_currency: "USD",
  salary_period: "monthly" as const,
  applied_at: "2026-01-01T00:00:00Z",
  created_at: "2026-01-01T00:00:00Z",
  ...over,
});

const act = (
  oppId: string,
  to: string,
  at: string,
  from = "applied",
) => ({
  opportunity_id: oppId,
  kind: "status_change",
  meta: JSON.stringify({ from, to }),
  occurred_at: at,
});

describe("toMonthly / monthlyFactor", () => {
  it("normaliza periodos con factores documentados", () => {
    expect(toMonthly(1000, "monthly")).toBe(1000);
    expect(toMonthly(10, "hourly")).toBe(1733.3);
    expect(toMonthly(100, "weekly")).toBeCloseTo(433.3, 0);
    expect(toMonthly(500, "project")).toBeNull();
    expect(monthlyFactor("project")).toBeNull();
  });
});

describe("median", () => {
  it("par e impar", () => {
    expect(median([1, 2, 3])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});

describe("computeStats", () => {
  it("embudo cuenta etapas alcanzadas y conversión", () => {
    const opps = [
      opp({ id: "a", status: "applied" }),
      opp({ id: "b", status: "interview" }),
      opp({ id: "c", status: "offer" }),
      opp({ id: "d", status: "hired" }),
      opp({ id: "e", status: "rejected" }),
      opp({ id: "f", status: "saved" }),
    ];
    const s: StatsResult = computeStats(opps, []);
    const byStage = Object.fromEntries(s.funnel.map((f) => [f.stage, f.count]));
    expect(byStage.applied).toBe(5); // a,b,c,d,e (f saved no)
    expect(byStage.interview).toBe(3); // b,c,d
    expect(byStage.technical_test).toBe(2); // c,d (b está en interview)
    expect(byStage.offer).toBe(2); // c,d
    expect(byStage.hired).toBe(1); // d
    expect(s.applied).toBe(5);
    expect(s.responseRate).toBe(80); // 4/5 respondieron (b,c,d,e)
    expect(s.interviewRate).toBe(60); // 3/5
    expect(s.successRate).toBe(50); // hired/(hired+rejected)=1/2
  });

  it("usa activity status_change para etapas aunque el estado actual sea final", () => {
    // Oferta rechazada tras entrevista: alcanzó interview aunque hoy sea rejected.
    const opps = [opp({ id: "x", status: "rejected" })];
    const s = computeStats(opps, [
      act("x", "interview", "2026-01-05T00:00:00Z"),
      act("x", "rejected", "2026-01-10T00:00:00Z", "interview"),
    ]);
    const byStage = Object.fromEntries(s.funnel.map((f) => [f.stage, f.count]));
    expect(byStage.interview).toBe(1);
    expect(byStage.hired).toBe(0); // rejected NO cuenta como hired
  });

  it("withdrawn no cuenta como respuesta", () => {
    const opps = [
      opp({ id: "w", status: "withdrawn" }),
      opp({ id: "r", status: "applied" }),
    ];
    const s = computeStats(opps, []);
    expect(s.responseRate).toBe(0);
  });

  it("tiempo de respuesta usa primer status_change posterior a applied", () => {
    const opps = [opp({ id: "t", status: "interview", applied_at: "2026-01-01T00:00:00Z" })];
    const s = computeStats(opps, [
      act("t", "interview", "2026-01-04T00:00:00Z"),
      act("t", "offer", "2026-01-20T00:00:00Z", "interview"),
    ]);
    expect(s.avgDaysToResponse).toBe(3);
    expect(s.medianDaysToResponse).toBe(3);
  });

  it("agrupa por semana, fuente y moneda sin mezclar", () => {
    const opps = [
      opp({ id: "1", source_url: "https://www.linkedin.com/jobs/1", salary_amount: 3000, salary_currency: "USD", salary_period: "monthly" }),
      opp({ id: "2", source_url: "https://linkedin.com/jobs/2", salary_amount: 4000, salary_currency: "USD", salary_period: "monthly" }),
      opp({ id: "3", source_url: "https://infojobs.net/offer/3", salary_amount: 2000, salary_currency: "EUR", salary_period: "monthly" }),
      opp({ id: "4", salary_amount: 50000, salary_currency: "USD", salary_period: "project" }), // no normalizable
    ];
    const s = computeStats(opps, []);
    expect(s.sources[0].domain).toBe("linkedin.com");
    expect(s.sources.find((x) => x.domain === "infojobs.net")?.count).toBe(1);
    const usd = s.salaries.find((x) => x.currency === "USD");
    const eur = s.salaries.find((x) => x.currency === "EUR");
    expect(usd?.avgMonthly).toBe(3500); // project excluido
    expect(usd?.count).toBe(2);
    expect(eur?.avgMonthly).toBe(2000);
    expect(s.weekly.length).toBeGreaterThan(0);
  });
});
