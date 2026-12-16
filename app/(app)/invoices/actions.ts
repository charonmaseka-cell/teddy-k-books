"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  centsToDecimalString,
  computeInvoiceTotals,
  MoneyInputError,
  parseMoneyToCents,
  type LineInput,
} from "@/lib/invoices/money";
import { nextInvoiceNumber } from "@/lib/invoices/numbering";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function getOwnedBusiness(supabase: Supabase) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: business } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!business) redirect("/onboarding");

  return business;
}

export type InvoiceFormState = { message: string | null };

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function createInvoice(
  _prev: InvoiceFormState,
  formData: FormData,
): Promise<InvoiceFormState> {
  const supabase = await createClient();
  const business = await getOwnedBusiness(supabase);

  const customerId = String(formData.get("customer_id") ?? "");
  const issueDate = String(formData.get("issue_date") ?? "");
  const dueDate = String(formData.get("due_date") ?? "");

  if (!customerId) return { message: "Choose a customer." };
  if (!ISO_DATE.test(issueDate) || !ISO_DATE.test(dueDate)) {
    return { message: "Enter both the issue date and the due date." };
  }
  if (dueDate < issueDate) {
    return { message: "The due date can't be before the issue date." };
  }

  const descriptions = formData.getAll("description").map(String);
  const quantities = formData.getAll("quantity").map(String);
  const unitPrices = formData.getAll("unit_price").map(String);

  const lines: LineInput[] = descriptions.map((description, index) => ({
    description,
    quantity: quantities[index] ?? "",
    unitPrice: unitPrices[index] ?? "",
  }));

  let totals;
  try {
    // Totals are always calculated on the server, never trusted from the form.
    totals = computeInvoiceTotals(lines);
  } catch (error) {
    return {
      message:
        error instanceof MoneyInputError
          ? error.message
          : "Check the line items and try again.",
    };
  }

  // Auto-number per business. unique(business_id, number) is the backstop.
  const { data: existing } = await supabase
    .from("invoices")
    .select("number")
    .eq("business_id", business.id);
  const number = nextInvoiceNumber((existing ?? []).map((row) => row.number));

  const { data: invoice, error: invoiceError } = await supabase
    .from("invoices")
    .insert({
      business_id: business.id,
      customer_id: customerId,
      number,
      issue_date: issueDate,
      due_date: dueDate,
      status: "draft",
      subtotal: centsToDecimalString(totals.subtotalCents),
      total: centsToDecimalString(totals.totalCents),
    })
    .select("id")
    .single();

  if (invoiceError || !invoice) {
    console.error("[createInvoice]", invoiceError);
    return {
      message:
        process.env.NODE_ENV !== "production"
          ? `Couldn't create the invoice. (dev: ${invoiceError?.code} ${invoiceError?.message})`
          : "Couldn't create the invoice. Please try again.",
    };
  }

  const { error: linesError } = await supabase.from("invoice_lines").insert(
    totals.lines.map((line, index) => ({
      invoice_id: invoice.id,
      description: line.description,
      quantity: String(line.quantityMillis / 1000),
      unit_price: centsToDecimalString(line.unitPriceCents),
      amount: centsToDecimalString(line.amountCents),
      position: index,
    })),
  );

  if (linesError) {
    console.error("[createInvoice] lines", linesError);
    // Don't leave a half-created invoice behind.
    await supabase.from("invoices").delete().eq("id", invoice.id);
    return { message: "Couldn't save the line items. Please try again." };
  }

  revalidatePath("/invoices");
  revalidatePath("/dashboard");
  redirect(`/invoices/${invoice.id}`);
}

export async function markInvoiceSent(formData: FormData) {
  const supabase = await createClient();
  const business = await getOwnedBusiness(supabase);

  const invoiceId = String(formData.get("invoice_id") ?? "");
  if (!invoiceId) return;

  const { error } = await supabase
    .from("invoices")
    .update({ status: "sent" })
    .eq("id", invoiceId)
    .eq("business_id", business.id)
    .eq("status", "draft");

  if (error) console.error("[markInvoiceSent]", error);
  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/invoices");
  revalidatePath("/dashboard");
}

export type PaymentFormState = { message: string | null };

export async function recordPayment(
  _prev: PaymentFormState,
  formData: FormData,
): Promise<PaymentFormState> {
  const supabase = await createClient();
  const business = await getOwnedBusiness(supabase);

  const invoiceId = String(formData.get("invoice_id") ?? "");
  const date = String(formData.get("date") ?? "");
  const amount = String(formData.get("amount") ?? "");

  if (!invoiceId) return { message: "Missing invoice." };
  if (!ISO_DATE.test(date)) return { message: "Enter the payment date." };

  let amountCents: number;
  try {
    amountCents = parseMoneyToCents(amount);
  } catch {
    return { message: "Enter an amount like 1200.00." };
  }
  if (amountCents <= 0) return { message: "The payment must be greater than zero." };

  const { data: invoice } = await supabase
    .from("invoices")
    .select("id, total")
    .eq("id", invoiceId)
    .eq("business_id", business.id)
    .maybeSingle();
  if (!invoice) return { message: "Invoice not found." };

  const { error } = await supabase.from("payments").insert({
    invoice_id: invoiceId,
    date,
    amount: centsToDecimalString(amountCents),
  });
  if (error) {
    console.error("[recordPayment]", error);
    return { message: "Couldn't record the payment. Please try again." };
  }

  // Full payment marks the invoice Paid; partial payments leave a balance.
  const { data: payments } = await supabase
    .from("payments")
    .select("amount")
    .eq("invoice_id", invoiceId);
  const paidCents = (payments ?? []).reduce(
    (sum, row) => sum + parseMoneyToCents(String(row.amount)),
    0,
  );
  const totalCents = parseMoneyToCents(String(invoice.total));

  if (paidCents >= totalCents && totalCents > 0) {
    await supabase
      .from("invoices")
      .update({ status: "paid" })
      .eq("id", invoiceId)
      .eq("business_id", business.id);
  }

  revalidatePath(`/invoices/${invoiceId}`);
  revalidatePath("/invoices");
  revalidatePath("/dashboard");
  return { message: null };
}
