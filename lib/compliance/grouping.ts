/**
 * Splitting generated obligations into the two deadline groups shown on Home
 * and on /calendar. Pure functions.
 *
 * - Overdue: status "overdue" AND the effective due date is before today AND
 *   not ticked off. A future date can never land here, even if a caller
 *   passes a stale status.
 * - Coming up: today onwards, dated, not done, not unresolved.
 */

import type { Obligation } from "./types";

type Dated = Pick<Obligation, "status" | "dueDate" | "unresolved">;

export function isOverdue(obligation: Dated, todayIso: string): boolean {
  return (
    !obligation.unresolved &&
    obligation.status === "overdue" &&
    Boolean(obligation.dueDate) &&
    (obligation.dueDate as string) < todayIso
  );
}

export function isComingUp(obligation: Dated, todayIso: string): boolean {
  return (
    !obligation.unresolved &&
    Boolean(obligation.dueDate) &&
    obligation.status !== "done" &&
    obligation.status !== "overdue" &&
    (obligation.dueDate as string) >= todayIso
  );
}

export function splitDeadlines<T extends Dated>(
  obligations: readonly T[],
  todayIso: string,
): { overdue: T[]; comingUp: T[] } {
  const overdue: T[] = [];
  const comingUp: T[] = [];
  for (const obligation of obligations) {
    if (isOverdue(obligation, todayIso)) overdue.push(obligation);
    else if (isComingUp(obligation, todayIso)) comingUp.push(obligation);
  }
  return { overdue, comingUp };
}
