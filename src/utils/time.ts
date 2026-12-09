const MINUTE = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

/** "hace 2 min" / "2 min ago" — relativo al momento actual. */
export function relativeTime(iso: string, locale: string): string {
  const diff = new Date(iso).getTime() - Date.now();
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat(locale, {
    numeric: "auto",
    style: "short",
  });
  if (abs >= 28 * DAY) return rtf.format(Math.round(diff / (30 * DAY)), "month");
  if (abs >= DAY) return rtf.format(Math.round(diff / DAY), "day");
  if (abs >= HOUR) return rtf.format(Math.round(diff / HOUR), "hour");
  if (abs >= MINUTE) return rtf.format(Math.round(diff / MINUTE), "minute");
  return rtf.format(Math.round(diff / 1000), "second");
}

/** "12 feb" / "Feb 12" para la columna de fechas del registro. */
export function shortDate(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(locale, {
    day: "2-digit",
    month: "short",
  });
}

/** Moneda compacta para píldoras: "+$25K". */
export function compactMoney(
  amount: number,
  currency: string,
  locale: string,
): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
    })
      .format(amount)
      .replace(/\s+/g, "");
  } catch {
    return `${amount.toLocaleString(locale)} ${currency}`;
  }
}
