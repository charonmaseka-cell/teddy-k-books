import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { InvoicePdfDocument, type InvoicePdfData } from "@/lib/invoices/invoice-pdf";
import { balanceDueCents, parseMoneyToCents } from "@/lib/invoices/money";
import { createClient } from "@/lib/supabase/server";

/** GET /invoices/:id/pdf — server-rendered invoice PDF download. */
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
    .select(
      "id, number, issue_date, due_date, total, subtotal, business_id, customers(name, email, address), invoice_lines(description, quantity, unit_price, amount, position), payments(amount)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!invoice) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { data: business } = await supabase
    .from("businesses")
    .select("name, address, email, payment_instructions")
    .eq("id", invoice.business_id)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!business) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const customer = Array.isArray(invoice.customers)
    ? invoice.customers[0]
    : invoice.customers;

  const lines = [...(invoice.invoice_lines ?? [])].sort(
    (a, b) => (a.position ?? 0) - (b.position ?? 0),
  );

  const totalCents = parseMoneyToCents(String(invoice.total ?? 0));
  const paidCents = (invoice.payments ?? []).reduce(
    (sum, p) => sum + parseMoneyToCents(String(p.amount)),
    0,
  );

  const data: InvoicePdfData = {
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
    lines: lines.map((line) => ({
      description: line.description,
      quantity: String(line.quantity),
      unitPriceCents: parseMoneyToCents(String(line.unit_price)),
      amountCents: parseMoneyToCents(String(line.amount)),
    })),
    subtotalCents: parseMoneyToCents(String(invoice.subtotal ?? invoice.total ?? 0)),
    totalCents,
    balanceDueCents: balanceDueCents(totalCents, paidCents),
  };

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
