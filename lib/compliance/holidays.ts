/**
 * Holiday calendars and business-day rules.
 *
 * Each jurisdiction has its OWN calendar and rule. Never apply the federal
 * calendar to Texas dates (or the other way round).
 *
 * Federal: IRC §7503 — a due date on a Saturday, Sunday or legal holiday moves
 * to the next business day. Legal holidays are the federal holidays plus
 * D.C. Emancipation Day (April 16; an IRS/D.C. rule, not a Texas one).
 *
 * Texas: the Comptroller's due-dates page
 * (https://comptroller.texas.gov/taxes/file-pay/due-dates.php) says a
 * reporting due date on a Saturday, Sunday or federal legal holiday moves to
 * the next business day. So the Texas calendar is the federal holiday list
 * WITHOUT D.C. Emancipation Day. It does not use the Texas Government Code
 * §662.003 state-office holiday list (San Jacinto Day, etc.).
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

/** Federal legal holidays observed in a calendar year, optionally with D.C. Emancipation Day. */
function federalHolidaysForYear(year: number, includeEmancipationDay: boolean): string[] {
  const dates = [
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
    // New Year's Day of next year when it is observed on Dec 31 of this year.
    fixed(year + 1, 1, 1),
  ];
  if (includeEmancipationDay) {
    dates.push(fixed(year, 4, 16)); // D.C. Emancipation Day (Sat → Apr 15, Sun → Apr 17)
  }
  return dates;
}

function makeSetCache(includeEmancipationDay: boolean) {
  const cache = new Map<number, Set<string>>();
  const setFor = (year: number): Set<string> => {
    let set = cache.get(year);
    if (!set) {
      set = new Set(federalHolidaysForYear(year, includeEmancipationDay));
      cache.set(year, set);
    }
    return set;
  };
  return (iso: string): boolean => {
    const year = Number(iso.slice(0, 4));
    // Check the neighbouring years too, so Dec 31 / Jan 1 observations are caught.
    return setFor(year - 1).has(iso) || setFor(year).has(iso) || setFor(year + 1).has(iso);
  };
}

// ---------------------------------------------------------------------------
// US federal legal holidays (+ D.C. Emancipation Day for federal dates)
// ---------------------------------------------------------------------------

/** Federal holidays plus D.C. Emancipation Day — used for US federal due dates. */
export const isFederalHoliday = makeSetCache(true);

// ---------------------------------------------------------------------------
// Texas — the federal legal holiday list WITHOUT D.C. Emancipation Day
// (Comptroller due-dates page: Saturday, Sunday or federal legal holiday
// moves to the next business day).
// ---------------------------------------------------------------------------

/** Federal legal holidays without D.C. Emancipation Day — used for Texas due dates. */
export const isTexasHoliday = makeSetCache(false);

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
