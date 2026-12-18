import "server-only";
import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { hashBytes } from "@/lib/receipts/hash";
import type { AdminClient } from "@/lib/supabase/admin";
import { InvoicePdfDocument } from "./invoice-pdf";
import { buildInvoicePdfData } from "./pdf-data";

export interface RenderedInvoicePdf {
  bytes: Uint8Array;
  sha256: string;
  number: string;
  total: string;
  dueDate: string;
  customerName: string;
  customerEmail: string | null;
  businessName: string;
  paymentInstructions: string | null;
}

/**
 * Render an invoice PDF from live data, scoped to the verified business.
 * Every query filters by business_id, so an invoice id from another business
 * returns null. Used by the WhatsApp email flow.
 */
export async function renderInvoicePdfForBusiness(
  admin: AdminClient,
  businessId: string,
  invoiceId: string,
): Promise<RenderedInvoicePdf | null> {
  const { data: invoice } = await admin
    .from("invoices")
    .select("id, number, issue_date, due_date, subtotal, total, customer_id, business_id")
    .eq("id", invoiceId)
    .eq("business_id", businessId)
    .maybeSingle();
  if (!invoice) return null;

  const { data: business } = await admin
    .from("businesses")
    .select("name, address, email, payment_instructions")
    .eq("id", businessId)
    .maybeSingle();
  if (!business) return null;

  const [customerResult, linesResult, paymentsResult] = await Promise.all([
    admin
      .from("customers")
      .select("name, email, address")
      .eq("id", invoice.customer_id)
      .eq("business_id", businessId)
      .maybeSingle(),
    admin
      .from("invoice_lines")
      .select("description, quantity, unit_price, amount, position")
      .eq("invoice_id", invoice.id),
    admin.from("payments").select("date, amount").eq("invoice_id", invoice.id),
  ]);
  const customer = customerResult.data ?? null;

  const data = buildInvoicePdfData({
    invoice,
    business,
    customer,
    lines: linesResult.data ?? [],
    payments: paymentsResult.data ?? [],
  });

  const document = createElement(InvoicePdfDocument, {
    data,
  }) as unknown as Parameters<typeof renderToBuffer>[0];
  const buffer = await renderToBuffer(document);
  const bytes = new Uint8Array(buffer);

  return {
    bytes,
    sha256: hashBytes(bytes),
    number: invoice.number as string,
    total: String(invoice.total ?? "0.00"),
    dueDate: invoice.due_date as string,
    customerName: (customer?.name as string) ?? "Customer",
    customerEmail: (customer?.email as string | null) ?? null,
    businessName: business.name as string,
    paymentInstructions: (business.payment_instructions as string | null) ?? null,
  };
}
