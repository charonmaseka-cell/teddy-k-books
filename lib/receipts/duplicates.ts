/**
 * Duplicate detection (BRIEF 4.4). Pure functions:
 *  - same uploaded file: SHA-256 hash match;
 *  - similar expense: same amount, date within 3 days, similar vendor.
 */
import { diffInDays } from "@/lib/compliance/dates";

export const SIMILAR_DATE_WINDOW_DAYS = 3;

export interface ExistingExpense {
  id: string;
  vendor: string;
  date: string;
  amountCents: number;
}

export interface ExpenseCandidate {
  vendor: string;
  date: string;
  amountCents: number;
}

/** Lowercase, strip accents and punctuation, normalise "&" to "and". */
export function normalizeVendor(vendor: string): string {
  return vendor
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const NOISE_WORDS = new Set(["the", "and", "llc", "inc", "co", "corp", "ltd", "of"]);

function vendorTokens(vendor: string): string[] {
  return normalizeVendor(vendor)
    .split(" ")
    .filter((token) => token.length > 0 && !NOISE_WORDS.has(token));
}

/**
 * Similar when the normalised names match, one contains the other, or they
 * share at least half of their meaningful words.
 */
export function vendorsSimilar(a: string, b: string): boolean {
  const na = normalizeVendor(a);
  const nb = normalizeVendor(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.length >= 3 && nb.length >= 3 && (na.includes(nb) || nb.includes(na))) {
    return true;
  }

  const ta = new Set(vendorTokens(a));
  const tb = new Set(vendorTokens(b));
  if (ta.size === 0 || tb.size === 0) return false;

  let shared = 0;
  for (const token of ta) if (tb.has(token)) shared++;
  const union = ta.size + tb.size - shared;
  return shared / union >= 0.5;
}

export function datesWithinWindow(aIso: string, bIso: string, days = SIMILAR_DATE_WINDOW_DAYS): boolean {
  return Math.abs(diffInDays(aIso, bIso)) <= days;
}

/** Existing expenses that look like the same purchase as the candidate. */
export function findSimilarExpenses(
  existing: readonly ExistingExpense[],
  candidate: ExpenseCandidate,
): ExistingExpense[] {
  return existing.filter(
    (expense) =>
      expense.amountCents === candidate.amountCents &&
      datesWithinWindow(expense.date, candidate.date) &&
      vendorsSimilar(expense.vendor, candidate.vendor),
  );
}

/** Existing expense already holding this file hash, if any. */
export function findFileDuplicate<T extends { id: string; file_hash: string | null }>(
  existing: readonly T[],
  fileHash: string,
): T | null {
  return existing.find((expense) => expense.file_hash === fileHash) ?? null;
}
