import { describe, expect, it } from "vitest";
import type { EventOccurrence, Opportunity } from "../db/types";
import { buildSidebarLog } from "./sidebarLog";

function opp(overrides: Partial<Opportunity> = {}): Opportunity {
  return {
    id: "o1",
    type: "job",
    company_name: "Dx Software",
    source_url: null,
    location: null,
    salary_amount: null,
    salary_currency: "USD",
    salary_period: "monthly",
    status: "applied",
    status_changed_at: null,
    is_favorite: 0,
    follow_up_snoozed_until: null,
    applied_at: "2026-12-05T10:00:00.000Z",
    notes: null,
    deleted_at: null,
    created_at: "2026-12-05T10:00:00.000Z",
    updated_at: "2026-12-05T10:00:00.000Z",
    ...overrides,
  };
}

function event(overrides: Partial<EventOccurrence> = {}): EventOccurrence {
  return {
    id: "e1",
    opportunity_id: "o1",
    title: "Entrevista técnica",
    occurrence_start: "2026-12-08T09:00:00.000Z",
    ...overrides,
  } as EventOccurrence;
}

describe("buildSidebarLog", () => {
  it("deriva los registros de ofertas y eventos reales", () => {
    const now = new Date("2026-12-09T00:00:00.000Z").getTime();
    const log = buildSidebarLog(
      [
        opp({
          status: "interview",
          status_changed_at: "2026-12-08T12:00:00.000Z",
          created_at: "2026-12-04T10:00:00.000Z",
        }),
      ],
      [event()],
      (status) => status,
      now,
    );

    expect(log.map((entry) => entry.kind)).toEqual([
      "status",
      "event",
      "applied",
      "created",
    ]);
    expect(log[0].text).toBe("interview · Dx Software");
    expect(log[1].text).toBe("Entrevista técnica · Dx Software");
  });

  it("ignora eventos futuros y limita el número de entradas", () => {
    const now = new Date("2026-12-09T00:00:00.000Z").getTime();

    expect(
      buildSidebarLog(
        [],
        [event({ occurrence_start: "2026-12-10T09:00:00.000Z" })],
        (status) => status,
        now,
      ),
    ).toEqual([]);

    const many = Array.from({ length: 5 }, (_, i) =>
      opp({
        id: `o${i}`,
        applied_at: `2026-12-0${i + 1}T10:00:00.000Z`,
      }),
    );
    expect(buildSidebarLog(many, [], (status) => status, now, 3)).toHaveLength(
      3,
    );
  });
});
