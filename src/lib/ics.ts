// Generador ICS mínimo (RFC 5545) para exportar eventos de woop.
// Sin dependencias: texto plano con escape, folding a 75 octetos y CRLF.

import { toIcalUtc } from "../domain/recurrence";

export interface IcsEventInput {
  /** UID estable del VEVENT (típicamente el id del evento). */
  uid: string;
  title: string;
  /** ISO 8601. */
  startsAt: string;
  endsAt?: string | null;
  location?: string | null;
  description?: string | null;
  /** Minutos de antelación para VALARM; 0/undefined = sin alarma. */
  reminderMinutes?: number | null;
  /** Valor RRULE ya serializado ("FREQ=WEEKLY;INTERVAL=1"). */
  recurrenceRule?: string | null;
  /** Ocurrencias excluidas (ISO), una línea EXDATE cada una. */
  exdates?: string[] | null;
}

/** Escape RFC 5545: \ ; , y saltos de línea. */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

function icsDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  // YYYYMMDDTHHMMSSZ
  return toIcalUtc(d).replace(/[-:]/g, "");
}

/** Folding RFC 5545: líneas >75 octetos se continúan con espacio inicial. */
export function foldIcsLine(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let currentBytes = 0;
  // Los límites se cuentan en octetos UTF-8; iteramos por code points.
  for (const ch of line) {
    const chBytes = new TextEncoder().encode(ch).length;
    const limit = parts.length === 0 ? 75 : 74; // la continuación come 1 octeto
    if (currentBytes + chBytes > limit) {
      parts.push(current);
      current = "";
      currentBytes = 0;
    }
    current += ch;
    currentBytes += chBytes;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function prop(name: string, value: string): string {
  return foldIcsLine(`${name}:${value}`);
}

/** Un VEVENT completo (con VALARM y RRULE/EXDATE si aplica). */
export function buildVEvent(ev: IcsEventInput, dtstamp: Date): string {
  const lines: string[] = ["BEGIN:VEVENT"];
  lines.push(prop("UID", ev.uid));
  lines.push(prop("DTSTAMP", icsDateTime(dtstamp.toISOString())));
  lines.push(prop("DTSTART", icsDateTime(ev.startsAt)));
  if (ev.endsAt) lines.push(prop("DTEND", icsDateTime(ev.endsAt)));
  if (ev.location) lines.push(prop("LOCATION", escapeIcsText(ev.location)));
  const desc = ev.description?.trim();
  if (desc) lines.push(prop("DESCRIPTION", escapeIcsText(desc)));
  lines.push(prop("SUMMARY", escapeIcsText(ev.title)));

  const mins = ev.reminderMinutes ?? 0;
  if (mins > 0) {
    lines.push("BEGIN:VALARM");
    lines.push(prop("TRIGGER", `-${minutesToIcalDuration(mins)}`));
    lines.push(prop("ACTION", "DISPLAY"));
    lines.push(prop("DESCRIPTION", escapeIcsText(`Recordatorio: ${ev.title}`)));
    lines.push("END:VALARM");
  }

  if (ev.recurrenceRule?.trim()) {
    lines.push(prop("RRULE", ev.recurrenceRule.trim()));
  }
  for (const ex of ev.exdates ?? []) {
    const iso = icsDateTime(ex);
    if (iso) lines.push(prop("EXDATE", iso));
  }
  lines.push("END:VEVENT");
  return lines.join("\r\n");
}

/** Minutos → duración iCal "PT30M" / "PT1H" / "PT1H30M". */
export function minutesToIcalDuration(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `PT${h}H${m}M`;
  if (h) return `PT${h}H`;
  return `PT${m}M`;
}

/** VCALENDAR completo con un VEVENT por entrada. */
export function buildICalendar(events: IcsEventInput[], productId = "-//woop//ES"): string {
  const now = new Date();
  const body = events.map((e) => buildVEvent(e, now)).join("\r\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:" + productId,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    body,
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
