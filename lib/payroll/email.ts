import "server-only";
import {
  checkSendApproval,
  type EmailDraftState,
  type EmailDraftStatus,
} from "@/lib/email/approval";
import { sendEmailWithResend } from "@/lib/email/resend";
import { formatDate } from "@/lib/format";
import { centsToDecimalString } from "@/lib/invoices/money";
import { normalizeVendor, vendorsSimilar } from "@/lib/receipts/duplicates";
import type { AdminClient } from "@/lib/supabase/admin";
import { EMAIL_DRAFT_TTL_MS, nextEmailRef } from "@/lib/whatsapp/invoice-email";
import { buildPayStatementEmail } from "./statement";
import { renderPayStatementPdfForBusiness } from "./pdf-service";

const MONTH_NAMES = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];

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

function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/**
 * WhatsApp: "Prepare Alex's December pay statement from the saved payroll figures."
 * Finds the saved statement for that employee and month, renders the exact PDF
 * and prepares email draft P-###. Nothing is sent until SEND P-###.
 */
export async function handlePreparePayStatement(
  admin: AdminClient,
  businessId: string,
  employeeName: string,
  month: string,
  nowIso: string,
): Promise<string> {
  const wanted = normalizeVendor(employeeName);
  const { data: employees } = await admin
    .from("payroll_employees")
    .select("id, name, email")
    .eq("business_id", businessId);
  const exact = (employees ?? []).filter((e) => normalizeVendor(e.name as string) === wanted);
  const matches =
    exact.length > 0
      ? exact
      : (employees ?? []).filter((e) => vendorsSimilar(e.name as string, employeeName));
  if (matches.length === 0) {
    return `I couldn't find saved payroll figures for "${employeeName}". Add them (signed in) at ${appUrl()}/pay-statements/new — nothing is emailed until you approve it.`;
  }
  if (matches.length > 1) {
    return `More than one employee matches "${employeeName}": ${matches
      .map((e) => e.name as string)
      .join(", ")}. Use the full name, e.g. "Prepare ${matches[0].name}'s ${month} pay statement from the saved payroll figures."`;
  }
  const employee = matches[0];

  const monthIndex = MONTH_NAMES.indexOf(month);
  const nowYear = Number(nowIso.slice(0, 4));
  const nowMonthIndex = Number(nowIso.slice(5, 7)) - 1;
  // A month later in the calendar than now means last year's statement.
  const year = monthIndex > nowMonthIndex ? nowYear - 1 : nowYear;

  const { data: statements } = await admin
    .from("pay_statements")
    .select("id, pay_period_start, status")
    .eq("business_id", businessId)
    .eq("employee_id", employee.id)
    .order("pay_period_start", { ascending: false });
  const statement = (statements ?? []).find((s) => {
    const start = s.pay_period_start as string;
    return Number(start.slice(0, 4)) === year && Number(start.slice(5, 7)) - 1 === monthIndex;
  });
  if (!statement) {
    return `No saved pay statement for ${employee.name} in ${month} ${year}. Add the payroll figures (signed in) at ${appUrl()}/pay-statements/new.`;
  }
  if (!employee.email) {
    return `${employee.name} has no email address saved. Add one on the pay statement page (${appUrl()}/pay-statements/${statement.id}), then send the request again.`;
  }

  const pdf = await renderPayStatementPdfForBusiness(admin, businessId, statement.id as string);
  if (!pdf) return "I couldn't render that pay statement PDF.";

  const email = buildPayStatementEmail({
    businessName: pdf.businessName,
    employeeName: pdf.employeeName,
    periodStart: formatDate(pdf.payPeriodStart),
    periodEnd: formatDate(pdf.payPeriodEnd),
    paymentDate: formatDate(pdf.paymentDate),
    net: centsToDecimalString(pdf.netCents),
  });

  const ref = await nextEmailRef(admin, businessId, "P");
  const expiresAt = new Date(Date.parse(nowIso) + EMAIL_DRAFT_TTL_MS).toISOString();
  const { error } = await admin.from("email_drafts").insert({
    business_id: businessId,
    kind: "pay_statement",
    related_id: statement.id,
    ref,
    status: "draft",
    recipient_email: employee.email as string,
    subject: email.subject,
    body_text: email.body,
    pdf_sha256: pdf.sha256,
    expires_at: expiresAt,
  });
  if (error) {
    console.error("[whatsapp] pay statement draft insert failed", error.message);
    return "I couldn't prepare that email draft. Please try again.";
  }

  return [
    `Pay statement email draft ${ref} — not sent yet`,
    `Statement: ${pdf.ref} for ${pdf.employeeName} (PDF version ${pdf.sha256.slice(0, 8)})`,
    `To: ${employee.email}`,
    `Subject: ${email.subject}`,
    "Message:",
    email.body,
    `Reply SEND ${ref} to approve this exact document, recipient and message, or CANCEL ${ref} to discard it.`,
  ].join("\n");
}

/** SEND P-### (WhatsApp) or the web Approve & send button. Sends once. */
export async function handleSendPayStatementDraft(
  admin: AdminClient,
  businessId: string,
  ref: string,
  nowIso: string,
): Promise<string> {
  const { data: row } = await admin
    .from("email_drafts")
    .select("*")
    .eq("business_id", businessId)
    .eq("ref", ref)
    .maybeSingle();
  if (!row || row.kind !== "pay_statement") {
    return `I couldn't find pay statement email draft ${ref} for this business.`;
  }
  const draft = toDraftState(row as EmailDraftRow);
  const pdf = await renderPayStatementPdfForBusiness(admin, businessId, draft.relatedId);

  const { data: existing } = await admin
    .from("outbound_emails")
    .select("status, error")
    .eq("draft_id", draft.id)
    .maybeSingle();

  const check = checkSendApproval({
    draft,
    businessId,
    currentPdfSha256: pdf?.sha256 ?? "",
    currentRecipientEmail: pdf?.employeeEmail ?? "",
    existingSend: existing
      ? { status: existing.status as "queued" | "sent" | "delivered" | "failed" | "uncertain", error: existing.error }
      : null,
    nowIso,
  });
  if (!check.ok) {
    if (check.code === "outdated" || check.code === "expired") {
      await admin
        .from("email_drafts")
        .update({ status: check.code === "expired" ? "expired" : "superseded" })
        .eq("id", draft.id)
        .eq("business_id", businessId);
    }
    return check.reply;
  }
  if (!pdf) return `I couldn't render the PDF for ${ref}.`;

  const { data: claimed, error: claimError } = await admin
    .from("outbound_emails")
    .insert({
      business_id: businessId,
      draft_id: draft.id,
      kind: "pay_statement",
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
  await admin
    .from("pay_statements")
    .update({ status: "approved", approved_at: nowIso })
    .eq("id", draft.relatedId)
    .eq("business_id", businessId)
    .eq("status", "draft");

  const outcome = await sendEmailWithResend(
    {
      to: draft.recipientEmail,
      subject: draft.subject,
      text: draft.bodyText,
      attachment: {
        filename: `pay-statement-${pdf.ref}.pdf`,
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
      .from("pay_statements")
      .update({ status: "sent" })
      .eq("id", draft.relatedId)
      .eq("business_id", businessId);
    return `Sent ${ref} to ${draft.recipientEmail}. The email provider accepted it; delivery status will update when the provider reports it.`;
  }
  if (outcome.status === "failed") {
    return `Sending ${ref} failed: ${outcome.error}. It was not sent. Cancel it and prepare a new draft to try again.`;
  }
  return `The result of sending ${ref} is uncertain (${outcome.error}). It may have been sent — nothing will be retried automatically. Check the pay statement page.`;
}
