/**
 * Holiday calendars and business-day rules.
 *
 * Each jurisdiction has its OWN calendar and rule. Never apply the federal
 * calendar to Texas dates (or the other way round).
 *
 * Federal: IRC §7503 — a due date on a Saturday, Sunday or legal holiday moves
 * to the next business day. Legal holidays are the federal holidays plus
 * D.C. Emancipation Day (April 16).
 *
 * Texas: a due date on a Saturday, Sunday or Texas state holiday moves to the
 * next business day, using Texas's own holiday list (which includes San
 * Jacinto Day and does not include Columbus Day).
 */

import { addDays, toIsoDate, utcDate, weekday } from "./dates";

// ---------------------------------------------------------------------------
// Calendar building blocks
// ---------------------------------------------------------------------------

/** n-th weekday (0=Sun..6=Sat) of a month, e.g. 3rd Monday of January. */
function nthWeekday(year: number, month: number, dayOfWeek: number, n: number): string {
  const first = utcDate(year, month, 1);
  const offset = (dayOfWeek - first.getUTCDay() + 7) % 7;
  return toIsoDate(utcDate(year, month, 1 + offset + (n - 1) * 7));
}

/** Last weekday (0=Sun..6=Sat) of a month, e.g. last Monday of May. */
function lastWeekday(year: number, month: number, dayOfWeek: number): string {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const last = utcDate(year, month, lastDay);
  const offset = (last.getUTCDay() - dayOfWeek + 7) % 7;
  return toIsoDate(utcDate(year, month, lastDay - offset));
}

/**
 * Observed date for a fixed-date holiday: Saturday → Friday before,
 * Sunday → Monday after, otherwise the day itself.
 * (For January 1 on a Saturday this returns December 31 of the prior year.)
 */
function observed(iso: string): string {
  const day = weekday(iso);
  if (day === 6) return addDays(iso, -1);
  if (day === 0) return addDays(iso, 1);
  return iso;
}

function fixed(year: number, month: number, day: number): string {
  return observed(toIsoDate(utcDate(year, month, day)));
}

// ---------------------------------------------------------------------------
// US federal holidays (+ D.C. Emancipation Day)
// ---------------------------------------------------------------------------

/** Holiday dates (observed) that fall in the given calendar year. */
function federalHolidaysForYear(year: number): string[] {
  return [
    fixed(year, 1, 1), // New Year's Day (may be observed Dec 31 of year-1)
    nthWeekday(year, 1, 1, 3), // Martin Luther King Jr. Day — 3rd Mon Jan
    nthWeekday(year, 2, 1, 3), // Washington's Birthday — 3rd Mon Feb
    lastWeekday(year, 5, 1), // Memorial Day — last Mon May
    fixed(year, 6, 19), // Juneteenth
    fixed(year, 7, 4), // Independence Day
    nthWeekday(year, 9, 1, 1), // Labor Day — 1st Mon Sep
    nthWeekday(year, 10, 1, 2), // Columbus Day — 2nd Mon Oct
    fixed(year, 11, 11), // Veterans Day
    nthWeekday(year, 11, 4, 4), // Thanksgiving — 4th Thu Nov
    fixed(year, 12, 25), // Christmas Day
    fixed(year, 4, 16), // D.C. Emancipation Day (Sat → Apr 15, Sun → Apr 17)
    // New Year's Day of next year when it is observed on Dec 31 of this year.
    fixed(year + 1, 1, 1),
  ];
}

const federalCache = new Map<number, Set<string>>();

function federalSet(year: number): Set<string> {
  let set = federalCache.get(year);
  if (!set) {
    set = new Set(federalHolidaysForYear(year));
    federalCache.set(year, set);
  }
  return set;
}

export function isFederalHoliday(iso: string): boolean {
  const year = Number(iso.slice(0, 4));
  // Check the neighbouring years too, so Dec 31 / Jan 1 observations are caught.
  return (
    federalSet(year - 1).has(iso) ||
    federalSet(year).has(iso) ||
    federalSet(year + 1).has(iso)
  );
}

// ---------------------------------------------------------------------------
// Texas state holidays
// ---------------------------------------------------------------------------

/** Texas Government Code §662.003 state holidays (observed dates). */
function texasHolidaysForYear(year: number): string[] {
  return [
    fixed(year, 1, 1), // New Year's Day
    nthWeekday(year, 1, 1, 3), // Martin Luther King Jr. Day — 3rd Mon Jan
    nthWeekday(year, 2, 1, 3), // Presidents' Day — 3rd Mon Feb
    fixed(year, 4, 21), // San Jacinto Day
    lastWeekday(year, 5, 1), // Memorial Day — last Mon May
    fixed(year, 6, 19), // Juneteenth (Emancipation Day in Texas)
    fixed(year, 7, 4), // Independence Day
    nthWeekday(year, 9, 1, 1), // Labor Day — 1st Mon Sep
    fixed(year, 11, 11), // Veterans Day
    nthWeekday(year, 11, 4, 4), // Thanksgiving — 4th Thu Nov
    fixed(year, 12, 25), // Christmas Day
    fixed(year + 1, 1, 1), // New Year's Day observed on Dec 31
  ];
}

const texasCache = new Map<number, Set<string>>();

function texasSet(year: number): Set<string> {
  let set = texasCache.get(year);
  if (!set) {
    set = new Set(texasHolidaysForYear(year));
    texasCache.set(year, set);
  }
  return set;
}

export function isTexasHoliday(iso: string): boolean {
  const year = Number(iso.slice(0, 4));
  return (
    texasSet(year - 1).has(iso) || texasSet(year).has(iso) || texasSet(year + 1).has(iso)
  );
}

// ---------------------------------------------------------------------------
// Business-day rule (shared shape, separate calendars)
// ---------------------------------------------------------------------------

/**
 * Move a date forward to the next business day under the given calendar.
 * Saturday, Sunday and holidays are skipped. Dates already on a business day
 * are returned unchanged.
 */
export function adjustToNextBusinessDay(
  iso: string,
  isHoliday: (dateIso: string) => boolean,
): string {
  let current = iso;
  while (true) {
    const day = weekday(current);
    if (day !== 0 && day !== 6 && !isHoliday(current)) return current;
    current = addDays(current, 1);
  }
}

/** US federal business-day rule (IRC §7503 + D.C. Emancipation Day). */
export function adjustFederalDate(iso: string): string {
  return adjustToNextBusinessDay(iso, isFederalHoliday);
}

/** Texas business-day rule (Texas state holidays). */
export function adjustTexasDate(iso: string): string {
  return adjustToNextBusinessDay(iso, isTexasHoliday);
}
