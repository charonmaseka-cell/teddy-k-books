/** Invoice numbering: INV-0001, INV-0002, … unique per business. */

const PATTERN = /^INV-(\d+)$/;

export function formatInvoiceNumber(sequence: number): string {
  return `INV-${String(sequence).padStart(4, "0")}`;
}

/**
 * Next number given the business's existing invoice numbers.
 * Gaps are fine (the highest number wins). Unparseable numbers are ignored.
 * The database's unique(business_id, number) constraint is the backstop for
 * concurrent creation.
 */
export function nextInvoiceNumber(existing: readonly string[]): string {
  let highest = 0;
  for (const number of existing) {
    const match = PATTERN.exec(number.trim());
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return formatInvoiceNumber(highest + 1);
}
