/**
 * Builds the invoice PDF view model from raw rows.
 * Business (sender) fields and customer (bill-to) fields come from separate
 * sources and are never mixed. Payments are applied at download time.
 */
import { balanceDueCents, parseMoneyToCents } from "./money";

export interface PdfInvoiceRow {
  number: string;
  issue_date: string;
  due_date: string;
  subtotal: string | number | null;
  total: string | number | null;
}

export interface PdfBusinessRow {
  name: string;
  address: string | null;
  email: string | null;
  payment_instructions: string | null;
}

export interface PdfCustomerRow {
  name: string;
  email: string | null;
  address: string | null;
}

export interface PdfLineRow {
  description: string;
  quantity: string | number;
  unit_price: string | number;
  amount: string | number;
  position: number | null;
}

export interface PdfPaymentRow {
  date: string;
  amount: string | number;
}

export interface InvoicePdfData {
  business: {
    name: string;
    address: string | null;
    email: string | null;
    paymentInstructions: string | null;
  };
  customer: {
    name: string;
    email: string | null;
    address: string | null;
  };
  invoice: {
    number: string;
    issueDate: string;
    dueDate: string;
  };
  lines: {
    description: string;
    quantity: string;
    unitPriceCents: number;
    amountCents: number;
  }[];
  subtotalCents: number;
  totalCents: number;
  paidCents: number;
  balanceDueCents: number;
  /** Payments received, oldest first — shown on the PDF. */
  payments: { date: string; amountCents: number }[];
}

export function buildInvoicePdfData(input: {
  invoice: PdfInvoiceRow;
  business: PdfBusinessRow;
  customer: PdfCustomerRow | null;
  lines: readonly PdfLineRow[];
  payments: readonly PdfPaymentRow[];
}): InvoicePdfData {
  const { invoice, business, customer } = input;

  const lines = [...input.lines]
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map((line) => ({
      description: line.description,
      quantity: String(line.quantity),
      unitPriceCents: parseMoneyToCents(String(line.unit_price)),
      amountCents: parseMoneyToCents(String(line.amount)),
    }));

  const payments = [...input.payments]
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .map((payment) => ({
      date: payment.date,
      amountCents: parseMoneyToCents(String(payment.amount)),
    }));

  const subtotalCents = parseMoneyToCents(String(invoice.subtotal ?? invoice.total ?? 0));
  const totalCents = parseMoneyToCents(String(invoice.total ?? 0));
  const paidCents = payments.reduce((sum, payment) => sum + payment.amountCents, 0);

  return {
    business: {
      name: business.name,
      address: business.address,
      email: business.email,
      paymentInstructions: business.payment_instructions,
    },
    customer: {
      name: customer?.name ?? "—",
      email: customer?.email ?? null,
      address: customer?.address ?? null,
    },
    invoice: {
      number: invoice.number,
      issueDate: invoice.issue_date,
      dueDate: invoice.due_date,
    },
    lines,
    subtotalCents,
    totalCents,
    paidCents,
    balanceDueCents: balanceDueCents(totalCents, paidCents),
    payments,
  };
}
