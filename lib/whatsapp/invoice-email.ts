import "server-only";
import {
  buildInvoiceEmail,
  checkSendApproval,
  type EmailDraftState,
  type EmailDraftStatus,
} from "@/lib/email/approval";
import { sendEmailWithResend } from "@/lib/email/resend";
import { formatDate } from "@/lib/format";
import { renderInvoicePdfForBusiness } from "@/lib/invoices/pdf-service";
import { centsToDecimalString, parseMoneyToCents } from "@/lib/invoices/money";
import { normalizeVendor, vendorsSimilar } from "@/lib/receipts/duplicates";
import type { AdminClient } from "@/lib/supabase/admin";
import { formatRef, refNumber } from "./commands";

export const EMAIL_DRAFT_TTL_MS = 24 * 60 * 60 * 1000;

type EmailDraftRow = {
  id: string;
  business_id: string;
  kind: "invoice" | "pay_statement";
  related_id: string;
  ref: string;
  status: EmailDraftStatus;
  recipient_email: string;
  subject: string;
  body_text: string;
  pdf_sha256: string;
  expires_at: string;
};

function toDraftState(row: EmailDraftRow): EmailDraftState {
  return {
    id: row.id,
    businessId: row.business_id,
    kind: row.kind,
    relatedId: row.related_id,
    ref: row.ref,
    status: row.status,
    recipientEmail: row.recipient_email,
    subject: row.subject,
    bodyText: row.body_text,
    pdfSha256: row.pdf_sha256,
    expiresAt: row.expires_at,
  };
}

export async function nextEmailRef(
  admin: AdminClient,
  businessId: string,
  prefix: "I" | "P",
): Promise<string> {
  const { data } = await admin
    .from("email_drafts")
    .select("ref")
    .eq("business_id", businessId)
    .like("ref", `${prefix}-%`);
  let max = 0;
  for (const row of data ?? []) {
    const n = refNumber(row.ref as string);
    if (n && n > max) max = n;
  }
  return formatRef(prefix, max + 1);
}

export async function loadEmailDraft(
  admin: AdminClient,
  businessId: string,
  ref: string,
): Promise<EmailDraftRow | null> {
  const { data } = await admin
    .from("email_drafts")
    .select("*")
    .eq("business_id", businessId)
    .eq("ref", ref)
    .maybeSingle();
  return (data as EmailDraftRow | null) ?? null;
}

async function expireOldEmailDrafts(admin: AdminClient, businessId: string, nowIso: string) {
  await admin
    .from("email_drafts")
    .update({ status: "expired" })
    .eq("business_id", businessId)
    .eq("status", "draft")
    .lte("expires_at", nowIso);
}

/** "Email invoice INV-0001 to Riverbend Cafe." → prepare draft I-###. */
export async function handleEmailInvoiceCommand(
  admin: AdminClient,
  businessId: string,
  invoiceNumber: string,
  customerName: string,
  nowIso: string,
): Promise<string> {
  await expireOldEmailDrafts(admin, businessId, nowIso);

  const { data: invoice } = await admin
    .from("invoices")
    .select("id, number, total, due_date, customer_id")
    .eq("business_id", businessId)
    .eq("number", invoiceNumber)
    .maybeSingle();
  if (!invoice) {
    return `I couldn't find invoice ${invoiceNumber} for this business.`;
  }

  // Match the named customer against saved customers of this business.
  const { data: customers } = await admin
    .from("customers")
    .select("id, name, email")
    .eq("business_id", businessId);
  const wanted = normalizeVendor(customerName);
  const exact = (customers ?? []).filter((c) => normalizeVendor(c.name as string) === wanted);
  const matches =
    exact.length > 0
      ? exact
      : (customers ?? []).filter((c) => vendorsSimilar(c.name as string, customerName));

  if (matches.length === 0) {
    return `I couldn't find a saved customer called "${customerName}". Add the customer in Teddy K Books → Customers first, then send the request again.`;
  }
  if (matches.length > 1) {
    return `More than one customer matches "${customerName}": ${matches
      .map((c) => c.name as string)
      .join(", ")}. Send the full customer name, e.g. "Email invoice ${invoiceNumber} to ${matches[0].name}".`;
  }
  const customer = matches[0];
  if (!customer.email) {
    return `${customer.name} has no email address saved. Add one in Teddy K Books → Customers, then send the request again.`;
  }

  const pdf = await renderInvoicePdfForBusiness(admin, businessId, invoice.id as string);
  if (!pdf) return `I couldn't prepare the PDF for ${invoiceNumber}.`;

  const totalDecimal = centsToDecimalString(parseMoneyToCents(String(invoice.total ?? 0)));
  const email = buildInvoiceEmail({
    businessName: pdf.businessName,
    customerName: customer.name as string,
    invoiceNumber: pdf.number,
    total: totalDecimal,
    dueDate: formatDate(pdf.dueDate),
    paymentInstructions: pdf.paymentInstructions,
  });

  const ref = await nextEmailRef(admin, businessId, "I");
  const expiresAt = new Date(Date.parse(nowIso) + EMAIL_DRAFT_TTL_MS).toISOString();
  const { error } = await admin.from("email_drafts").insert({
    business_id: businessId,
    kind: "invoice",
    related_id: invoice.id,
    ref,
    status: "draft",
    recipient_email: customer.email as string,
    subject: email.subject,
    body_text: email.body,
    pdf_sha256: pdf.sha256,
    expires_at: expiresAt,
  });
  if (error) {
    console.error("[whatsapp] email draft insert failed", error.message);
    return "I couldn't prepare that email draft. Please try again.";
  }

  return [
    `Invoice email draft ${ref} — not sent yet`,
    `Invoice: ${pdf.number} (PDF version ${pdf.sha256.slice(0, 8)})`,
    `To: ${customer.email}`,
    `Subject: ${email.subject}`,
    "Message:",
    email.body,
    `Reply SEND ${ref} to approve this exact document, recipient and message, or CANCEL ${ref} to discard it.`,
  ].join("\n");
}

/** SEND I-### — send the exact approved invoice email once. */
export async function handleSendInvoiceDraft(
  admin: AdminClient,
  businessId: string,
  ref: string,
  nowIso: string,
): Promise<string> {
  const row = await loadEmailDraft(admin, businessId, ref);
  if (!row || row.kind !== "invoice") {
    return `I couldn't find invoice email draft ${ref} for this business.`;
  }
  const draft = toDraftState(row);

  // Re-render the PDF now: approval is bound to this exact version.
  const pdf = await renderInvoicePdfForBusiness(admin, businessId, draft.relatedId);
  const { data: invoiceRow } = await admin
    .from("invoices")
    .select("customer_id")
    .eq("id", draft.relatedId)
    .eq("business_id", businessId)
    .maybeSingle();
  const { data: customer } = invoiceRow
    ? await admin
        .from("customers")
        .select("email")
        .eq("business_id", businessId)
        .eq("id", invoiceRow.customer_id)
        .maybeSingle()
    : { data: null };

  const { data: existing } = await admin
    .from("outbound_emails")
    .select("status, error")
    .eq("draft_id", draft.id)
    .maybeSingle();

  const check = checkSendApproval({
    draft,
    businessId,
    currentPdfSha256: pdf?.sha256 ?? "",
    currentRecipientEmail: (customer?.email as string | null) ?? "",
    existingSend: existing
      ? { status: existing.status as "queued" | "sent" | "delivered" | "failed" | "uncertain", error: existing.error }
      : null,
    nowIso,
  });
  if (!check.ok) {
    if (check.code === "outdated") {
      await admin
        .from("email_drafts")
        .update({ status: "superseded" })
        .eq("id", draft.id)
        .eq("business_id", businessId);
    }
    if (check.code === "expired") {
      await admin
        .from("email_drafts")
        .update({ status: "expired" })
        .eq("id", draft.id)
        .eq("business_id", businessId);
    }
    return check.reply;
  }
  if (!pdf) return `I couldn't render the PDF for ${ref}.`;

  // Claim the send: unique idempotency key = draft id. A repeated SEND loses
  // this insert and stops here, so the email is attempted at most once.
  const { data: claimed, error: claimError } = await admin
    .from("outbound_emails")
    .insert({
      business_id: businessId,
      draft_id: draft.id,
      kind: "invoice",
      related_id: draft.relatedId,
      idempotency_key: draft.id,
      recipient_email: draft.recipientEmail,
      subject: draft.subject,
      status: "queued",
    })
    .select("id")
    .single();
  if (claimError || !claimed) {
    return `${ref} is already being sent or was already sent. It won't be sent again.`;
  }

  await admin
    .from("email_drafts")
    .update({ status: "queued", approved_at: nowIso })
    .eq("id", draft.id)
    .eq("business_id", businessId);

  const outcome = await sendEmailWithResend(
    {
      to: draft.recipientEmail,
      subject: draft.subject,
      text: draft.bodyText,
      attachment: {
        filename: `${pdf.number}.pdf`,
        contentBase64: Buffer.from(pdf.bytes).toString("base64"),
      },
    },
    draft.id,
  );

  await admin
    .from("outbound_emails")
    .update({
      status: outcome.status,
      provider_message_id: outcome.status === "sent" ? outcome.providerMessageId : null,
      error: outcome.status === "sent" ? null : outcome.error,
    })
    .eq("id", claimed.id)
    .eq("business_id", businessId);
  await admin
    .from("email_drafts")
    .update({ status: outcome.status })
    .eq("id", draft.id)
    .eq("business_id", businessId);

  if (outcome.status === "sent") {
    await admin
      .from("invoices")
      .update({ status: "sent" })
      .eq("id", draft.relatedId)
      .eq("business_id", businessId)
      .eq("status", "draft");
    return `Sent ${ref} to ${draft.recipientEmail}. The email provider accepted it; delivery status will update when the provider reports it.`;
  }
  if (outcome.status === "failed") {
    return `Sending ${ref} failed: ${outcome.error}. It was not sent. Cancel it and prepare a new draft to try again.`;
  }
  return `The result of sending ${ref} is uncertain (${outcome.error}). It may have been sent — nothing will be retried automatically. Check the sending history on the invoice.`;
}

/** CANCEL I-### / P-### — cancel a draft that has not been sent. */
export async function handleCancelEmailDraft(
  admin: AdminClient,
  businessId: string,
  ref: string,
  nowIso: string,
): Promise<string> {
  const row = await loadEmailDraft(admin, businessId, ref);
  if (!row) return `I couldn't find draft ${ref} for this business.`;
  if (row.status === "cancelled" || row.status === "superseded" || row.status === "expired") {
    return `${ref} is already ${row.status}.`;
  }
  if (row.status !== "draft") {
    return `${ref} was already approved or sent, so it can't be cancelled.`;
  }
  await admin
    .from("email_drafts")
    .update({ status: "cancelled", cancelled_at: nowIso })
    .eq("id", row.id)
    .eq("business_id", businessId)
    .eq("status", "draft");
  return `Cancelled ${ref}. Nothing was sent.`;
}
