import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { InvoicePdfDocument } from "@/lib/invoices/invoice-pdf";
import { buildInvoicePdfData } from "@/lib/invoices/pdf-data";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /invoices/:id/pdf — server-rendered invoice PDF download.
 *
 * Reads everything live on every request (no caching): the invoice, the
 * business's invoice details, the customer linked to invoice.customer_id,
 * the lines and the payments recorded so far. Each comes from its own table
 * with explicit filters, so sender and bill-to details can never mix.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: invoice } = await supabase
    .from("invoices")
    .select("id, number, issue_date, due_date, subtotal, total, customer_id, business_id")
    .eq("id", id)
    .maybeSingle();
  if (!invoice) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Sender: the owner's own business (Settings → Invoice details).
  const { data: business } = await supabase
    .from("businesses")
    .select("name, address, email, payment_instructions")
    .eq("id", invoice.business_id)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!business) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Bill-to: the customer this invoice points at, in the same business.
  const [customerResult, linesResult, paymentsResult] = await Promise.all([
    supabase
      .from("customers")
      .select("name, email, address")
      .eq("id", invoice.customer_id)
      .eq("business_id", invoice.business_id)
      .maybeSingle(),
    supabase
      .from("invoice_lines")
      .select("description, quantity, unit_price, amount, position")
      .eq("invoice_id", invoice.id),
    supabase
      .from("payments")
      .select("date, amount")
      .eq("invoice_id", invoice.id),
  ]);

  if (customerResult.error) console.error("[invoice pdf] customer", customerResult.error);
  if (linesResult.error) console.error("[invoice pdf] lines", linesResult.error);
  if (paymentsResult.error) console.error("[invoice pdf] payments", paymentsResult.error);

  const data = buildInvoicePdfData({
    invoice,
    business,
    customer: customerResult.data ?? null,
    lines: linesResult.data ?? [],
    payments: paymentsResult.data ?? [],
  });

  const document = createElement(InvoicePdfDocument, {
    data,
  }) as unknown as Parameters<typeof renderToBuffer>[0];
  const buffer = await renderToBuffer(document);

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${invoice.number}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
