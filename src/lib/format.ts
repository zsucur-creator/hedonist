/**
 * Localisation for HEDONIST: de-CH, CHF, metric, °C, 24h, DD.MM.YYYY,
 * Europe/Zurich. Swiss orthography (no «ß») applies to all UI copy.
 */
export const LOCALE = "de-CH";
export const TIME_ZONE = "Europe/Zurich";
export const CURRENCY = "CHF";

const dateFmt = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: TIME_ZONE,
});
const timeFmt = new Intl.DateTimeFormat(LOCALE, {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: TIME_ZONE,
});
const longDateFmt = new Intl.DateTimeFormat(LOCALE, {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: TIME_ZONE,
});
const chfFmt = new Intl.NumberFormat(LOCALE, { style: "currency", currency: CURRENCY });
const numFmt = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 });

type DateInput = Date | string | number;
const toDate = (d: DateInput) => (d instanceof Date ? d : new Date(d));

/** 29.11.2026 */
export function formatDate(d: DateInput): string {
  return dateFmt.format(toDate(d));
}
/** 18:30 */
export function formatTime(d: DateInput): string {
  return timeFmt.format(toDate(d));
}
/** 29.11.2026, 18:30 */
export function formatDateTime(d: DateInput): string {
  return `${formatDate(d)}, ${formatTime(d)}`;
}
/** Sonntag, 29. November */
export function formatLongDate(d: DateInput): string {
  return longDateFmt.format(toDate(d));
}
/** CHF 245.50 */
export function formatCHF(amount: number): string {
  return chfFmt.format(amount);
}
export function formatNumber(n: number): string {
  return numFmt.format(n);
}
/** 180 °C */
export function formatTemperature(celsius: number): string {
  return `${numFmt.format(celsius)} °C`;
}
/** 1 h 15 min · 45 min */
export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return "–";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** Hour of day in Zurich, independent of the device time zone. */
export function zurichHour(d: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat(LOCALE, { hour: "numeric", hourCycle: "h23", timeZone: TIME_ZONE }).format(d),
  );
}

export function greeting(d: Date = new Date()): string {
  const h = zurichHour(d);
  if (h < 5) return "Gute Nacht";
  if (h < 11) return "Guten Morgen";
  if (h < 17) return "Guten Tag";
  return "Guten Abend";
}

/** Relative wording for recent activity: «heute», «gestern», «vor 3 Tagen», else date. */
export function formatRelativeDay(d: DateInput, now: Date = new Date()): string {
  const key = (x: Date) => dateFmt.format(x);
  const date = toDate(d);
  if (key(date) === key(now)) return "heute";
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (key(date) === key(y)) return "gestern";
  const days = Math.floor((now.getTime() - date.getTime()) / 86_400_000);
  if (days > 1 && days < 7) return `vor ${days} Tagen`;
  return formatDate(date);
}
