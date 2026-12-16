/** UI formatting: US dollars and MM/DD/YYYY dates (BRIEF section 9). */

export function formatMoney(value: number | string | null | undefined): string {
  const amount = typeof value === "string" ? Number(value) : (value ?? 0);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number.isFinite(amount) ? amount : 0);
}

/** "2027-01-15" → "01/15/2027" (also accepts a Date or an ISO timestamp). */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  if (value instanceof Date) {
    return formatDateParts(
      value.getUTCFullYear(),
      value.getUTCMonth() + 1,
      value.getUTCDate(),
    );
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  return formatDateParts(Number(match[1]), Number(match[2]), Number(match[3]));
}

function formatDateParts(year: number, month: number, day: number): string {
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${mm}/${dd}/${String(year).padStart(4, "0")}`;
}

/**
 * True only for absolute http:// or https:// URLs. Used before rendering any
 * user-supplied source URL as a link, and before saving one.
 */
export function isHttpUrl(value: string | null | undefined): boolean {
  return safeHttpUrl(value) !== null;
}

/** Returns the trimmed URL when it is http(s), otherwise null. */
export function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    return url.protocol === "https:" || url.protocol === "http:" ? trimmed : null;
  } catch {
    return null;
  }
}

/** Today's date on the server, as YYYY-MM-DD. */
export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
