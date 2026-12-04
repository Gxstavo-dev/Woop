import { describe, expect, it } from "vitest";
import {
  buildICalendar,
  buildVEvent,
  escapeIcsText,
  foldIcsLine,
  minutesToIcalDuration,
} from "./ics";

const base = {
  uid: "evt-1",
  title: "Entrevista",
  startsAt: "2026-03-10T15:30:00.000Z",
  endsAt: "2026-03-10T16:30:00.000Z",
};

describe("escapeIcsText", () => {
  it("escapa comas, punto y coma, backslash y saltos", () => {
    expect(escapeIcsText('a,b;c\\d\ne\rf')).toBe("a\\,b\\;c\\\\d\\ne\\nf");
  });
});

describe("foldIcsLine", () => {
  it("no toca líneas cortas", () => {
    expect(foldIcsLine("SUMMARY:Corta")).toBe("SUMMARY:Corta");
  });

  it("folding a 75 octetos con continuación", () => {
    const long = "SUMMARY:" + "x".repeat(100);
    const folded = foldIcsLine(long);
    const lines = folded.split("\r\n");
    expect(lines.length).toBeGreaterThan(1);
    expect(lines[0].length).toBeLessThanOrEqual(75);
    for (const l of lines.slice(1)) expect(l.startsWith(" ")).toBe(true);
  });
});

describe("minutesToIcalDuration", () => {
  it("convierte minutos a PT", () => {
    expect(minutesToIcalDuration(30)).toBe("PT30M");
    expect(minutesToIcalDuration(60)).toBe("PT1H");
    expect(minutesToIcalDuration(90)).toBe("PT1H30M");
  });
});

describe("buildVEvent", () => {
  const dtstamp = new Date("2026-03-01T00:00:00Z");

  it("genera VEVENT con DTSTART/DTEND en UTC", () => {
    const ics = buildVEvent(base, dtstamp);
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("DTSTART:20260310T153000Z");
    expect(ics).toContain("DTEND:20260310T163000Z");
    expect(ics).toContain("SUMMARY:Entrevista");
    expect(ics).toContain("END:VEVENT");
  });

  it("añade VALARM solo si reminderMinutes > 0", () => {
    expect(buildVEvent({ ...base, reminderMinutes: 30 }, dtstamp)).toContain(
      "TRIGGER:-PT30M",
    );
    expect(buildVEvent({ ...base, reminderMinutes: 0 }, dtstamp)).not.toContain(
      "VALARM",
    );
  });

  it("incluye RRULE y EXDATE", () => {
    const ics = buildVEvent(
      {
        ...base,
        recurrenceRule: "FREQ=WEEKLY;INTERVAL=1",
        exdates: ["2026-03-17T15:30:00.000Z"],
      },
      dtstamp,
    );
    expect(ics).toContain("RRULE:FREQ=WEEKLY;INTERVAL=1");
    expect(ics).toContain("EXDATE:20260317T153000Z");
  });

  it("escapa SUMMARY con comas y saltos", () => {
    const ics = buildVEvent({ ...base, title: "Reunión, final\nimportante" }, dtstamp);
    expect(ics).toContain("SUMMARY:Reunión\\, final\\nimportante");
  });
});

describe("buildICalendar", () => {
  it("envuelve VEVENTs en VCALENDAR con CRLF", () => {
    const ics = buildICalendar([base]);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("VERSION:2.0");
    expect(ics).toContain("BEGIN:VEVENT");
  });
});
