/**
 * Cash overview helpers (BRIEF 4.5). Pure functions, dollar amounts.
 * "Cash surplus" is cash in minus cash out — never called profit.
 */

export const DEFAULT_SET_ASIDE_RATE = 25;

export const NO_SET_ASIDE_MESSAGE =
  "No set-aside suggested from this period's cash surplus.";

function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Cash in minus cash out, rounded to cents. */
export function cashSurplus(cashIn: number, cashOut: number): number {
  return roundCents(cashIn - cashOut);
}

/**
 * Suggested tax set-aside: `ratePercent` of a positive cash surplus, rounded
 * to cents. When cash surplus is zero or negative the suggestion is $0.00 —
 * never a negative amount.
 */
export function suggestSetAside(surplus: number, ratePercent: number): number {
  if (!Number.isFinite(surplus) || surplus <= 0) return 0;
  if (!Number.isFinite(ratePercent) || ratePercent <= 0) return 0;
  return roundCents((surplus * ratePercent) / 100);
}

export function setAsideMessage(surplus: number): string | null {
  return surplus <= 0 ? NO_SET_ASIDE_MESSAGE : null;
}

/**
 * Cash out: confirmed expenses that are NOT linked to another expense.
 * A duplicate confirmed as "Same expense, link them" carries a
 * linked_expense_id and must not count twice.
 */
export function sumCashOut(
  expenses: readonly { amount: string | number; linkedExpenseId: string | null }[],
): number {
  const total = expenses
    .filter((expense) => expense.linkedExpenseId === null)
    .reduce((sum, expense) => sum + Number(expense.amount ?? 0), 0);
  return roundCents(total);
}
