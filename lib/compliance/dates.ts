/**
 * Small ISO-date helpers (YYYY-MM-DD) working in UTC so results never depend
 * on the server's timezone.
 */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function utcDate(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day));
}

export function isValidIsoDate(iso: string): boolean {
  const match = ISO_DATE.exec(iso);
  if (!match) return false;
  const [, y, m, d] = match.map(Number);
  const date = utcDate(y, m, d);
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

export function parseIsoDate(iso: string): Date {
  const match = ISO_DATE.exec(iso);
  if (!match) throw new Error(`Invalid ISO date: ${iso}`);
  const [, y, m, d] = match.map(Number);
  const date = utcDate(y, m, d);
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    throw new Error(`Invalid ISO date: ${iso}`);
  }
  return date;
}

export function toIsoDate(date: Date): string {
  const y = String(date.getUTCFullYear()).padStart(4, "0");
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Add (or subtract) whole days. */
export function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toIsoDate(date);
}

/** 0 = Sunday … 6 = Saturday. */
export function weekday(iso: string): number {
  return parseIsoDate(iso).getUTCDay();
}

export function yearOf(iso: string): number {
  return parseIsoDate(iso).getUTCFullYear();
}

/** Add months, clamping the day to the end of the target month. */
export function addMonths(iso: string, months: number): string {
  const date = parseIsoDate(iso);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();
  const targetMonthIndex = month + months;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return toIsoDate(utcDate(targetYear, targetMonth + 1, Math.min(day, lastDay)));
}

/** Whole days from `fromIso` to `toIso` (negative if `toIso` is earlier). */
export function diffInDays(fromIso: string, toIso: string): number {
  const ms = parseIsoDate(toIso).getTime() - parseIsoDate(fromIso).getTime();
  return Math.round(ms / 86_400_000);
}
