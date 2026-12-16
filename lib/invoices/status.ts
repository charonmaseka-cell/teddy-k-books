/** Invoice status rules (BRIEF 4.3): Draft, Sent, Paid, Overdue only. */

export type InvoiceStatus = "draft" | "sent" | "paid" | "overdue";

export interface StatusInput {
  status: InvoiceStatus;
  dueDate: string;
  totalCents: number;
  paidCents: number;
}

/**
 * - Paid when payments cover the total (a positive total).
 * - Overdue when a sent invoice is past its due date and not fully paid.
 * - Drafts are never overdue; a paid invoice stays paid.
 */
export function invoiceStatus(input: StatusInput, todayIso: string): InvoiceStatus {
  if (input.totalCents > 0 && input.paidCents >= input.totalCents) return "paid";
  if (
    (input.status === "sent" || input.status === "overdue") &&
    input.dueDate < todayIso
  ) {
    return "overdue";
  }
  return input.status;
}
