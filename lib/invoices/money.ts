/**
 * Invoice money math in integer cents (AGENTS.md: exact decimal handling).
 * Quantities are thousandths; unit prices are cents. Line totals are rounded
 * half-up to the nearest cent, then summed — no float accumulation.
 */

export interface LineInput {
  description: string;
  quantity: string | number;
  unitPrice: string | number;
}

export interface ComputedLine {
  description: string;
  quantity: string;
  unitPrice: string;
  quantityMillis: number;
  unitPriceCents: number;
  amountCents: number;
}

export interface InvoiceTotals {
  lines: ComputedLine[];
  subtotalCents: number;
  totalCents: number;
}

export class MoneyInputError extends Error {}

export function roundHalfUp(value: number): number {
  return Math.floor(value + 0.5);
}

/** "$1,234.50" | "1234.5" | 1234.5 → 123450. Rejects anything else. */
export function parseMoneyToCents(input: string | number): number {
  const raw = String(input).trim().replace(/^\$/, "").replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
    throw new MoneyInputError(`Invalid amount: ${input}`);
  }
  const [whole, fraction = ""] = raw.split(".");
  return Number(whole) * 100 + Number((fraction + "00").slice(0, 2));
}

/** "2" | "2.5" | "0.125" → 2000 | 2500 | 125. */
export function parseQuantityToMillis(input: string | number): number {
  const raw = String(input).trim();
  if (!/^\d+(\.\d{1,3})?$/.test(raw)) {
    throw new MoneyInputError(`Invalid quantity: ${input}`);
  }
  const [whole, fraction = ""] = raw.split(".");
  return Number(whole) * 1000 + Number((fraction + "000").slice(0, 3));
}

/** Line amount in cents: quantity × unit price, rounded half-up to a cent. */
export function lineTotalCents(
  quantity: string | number,
  unitPrice: string | number,
): number {
  const quantityMillis = parseQuantityToMillis(quantity);
  const unitPriceCents = parseMoneyToCents(unitPrice);
  return roundHalfUp((quantityMillis * unitPriceCents) / 1000);
}

/** 123450 → "1234.50"; -500 → "-5.00". */
export function centsToDecimalString(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/**
 * Validates lines and computes subtotal/total on the server.
 * Throws MoneyInputError with a readable message on bad input.
 */
export function computeInvoiceTotals(lines: readonly LineInput[]): InvoiceTotals {
  if (lines.length === 0) {
    throw new MoneyInputError("Add at least one line item.");
  }

  const computed = lines.map((line) => {
    const description = line.description.trim();
    if (!description) throw new MoneyInputError("Every line needs a description.");

    const quantityMillis = parseQuantityToMillis(line.quantity);
    if (quantityMillis <= 0) {
      throw new MoneyInputError("Quantities must be greater than zero.");
    }
    const unitPriceCents = parseMoneyToCents(line.unitPrice);

    return {
      description,
      quantity: String(line.quantity),
      unitPrice: String(line.unitPrice),
      quantityMillis,
      unitPriceCents,
      amountCents: roundHalfUp((quantityMillis * unitPriceCents) / 1000),
    };
  });

  const subtotalCents = computed.reduce((sum, line) => sum + line.amountCents, 0);
  return { lines: computed, subtotalCents, totalCents: subtotalCents };
}

export function balanceDueCents(totalCents: number, paidCents: number): number {
  return Math.max(0, totalCents - paidCents);
}
