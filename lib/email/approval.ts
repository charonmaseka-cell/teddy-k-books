/**
 * Document-email approval rules (brief 4.6.3). Pure functions: whether a
 * SEND command may send a draft, and how a provider outcome is classified.
 * Approval is bound to the PDF hash, recipient and content stored on the
 * draft; any change invalidates it.
 */

export type EmailDraftStatus =
  | "draft"
  | "approved"
  | "queued"
  | "sent"
  | "delivered"
  | "failed"
  | "uncertain"
  | "cancelled"
  | "superseded"
  | "expired";

export interface EmailDraftState {
  id: string;
  businessId: string;
  kind: "invoice" | "pay_statement";
  relatedId: string;
  ref: string;
  status: EmailDraftStatus;
  recipientEmail: string;
  subject: string;
  bodyText: string;
  pdfSha256: string;
  expiresAt: string;
}

export interface ExistingSend {
  status: "queued" | "sent" | "delivered" | "failed" | "uncertain";
  error?: string | null;
}

export type SendCheckCode =
  | "ok"
  | "not_found"
  | "expired"
  | "closed"
  | "outdated"
  | "already_sent"
  | "in_flight"
  | "uncertain_before"
  | "failed_before";

export type SendCheck =
  | { ok: true }
  | { ok: false; code: SendCheckCode; reply: string };

/**
 * Decide whether SEND <ref> may proceed for the verified business.
 * - A draft from another business is reported as not found.
 * - An existing send row for the draft means it is never sent again.
 * - The current PDF hash and recipient must match the approved draft.
 */
export function checkSendApproval(input: {
  draft: EmailDraftState | null;
  businessId: string;
  currentPdfSha256: string;
  currentRecipientEmail: string;
  existingSend: ExistingSend | null;
  nowIso: string;
}): SendCheck {
  const { draft, businessId, currentPdfSha256, currentRecipientEmail, existingSend, nowIso } = input;
  if (!draft || draft.businessId !== businessId) {
    return { ok: false, code: "not_found", reply: "I couldn't find that draft for this business." };
  }
  const ref = draft.ref;

  if (existingSend) {
    if (existingSend.status === "sent" || existingSend.status === "delivered") {
      return {
        ok: false,
        code: "already_sent",
        reply: `${ref} was already sent to ${draft.recipientEmail}. It won't be sent again.`,
      };
    }
    if (existingSend.status === "queued") {
      return {
        ok: false,
        code: "in_flight",
        reply: `${ref} is already being sent. Check the sending history before trying again.`,
      };
    }
    if (existingSend.status === "uncertain") {
      return {
        ok: false,
        code: "uncertain_before",
        reply: `${ref} had an uncertain send result earlier, so it may already have arrived. Nothing was resent. Check the sending history.`,
      };
    }
    return {
      ok: false,
      code: "failed_before",
      reply: `${ref} failed to send earlier${existingSend.error ? ` (${existingSend.error})` : ""}. It won't be retried automatically — cancel it and prepare a new draft.`,
    };
  }

  if (draft.status === "expired") {
    return { ok: false, code: "expired", reply: `${ref} has expired. Prepare a new draft.` };
  }
  if (draft.status === "cancelled" || draft.status === "superseded") {
    return {
      ok: false,
      code: "closed",
      reply: `${ref} was ${draft.status}. Prepare a new draft to send it.`,
    };
  }
  if (draft.expiresAt <= nowIso) {
    return { ok: false, code: "expired", reply: `${ref} has expired. Prepare a new draft.` };
  }
  if (draft.status !== "draft" && draft.status !== "approved") {
    return { ok: false, code: "closed", reply: `${ref} can't be sent from its current state.` };
  }
  if (draft.pdfSha256 !== currentPdfSha256) {
    return {
      ok: false,
      code: "outdated",
      reply: `${ref} was prepared for an earlier version of the document, and the PDF has changed since. Nothing was sent. Send the request again to prepare a new draft.`,
    };
  }
  if (draft.recipientEmail.toLowerCase() !== currentRecipientEmail.toLowerCase()) {
    return {
      ok: false,
      code: "outdated",
      reply: `${ref} was prepared for ${draft.recipientEmail}, but the saved recipient is now ${currentRecipientEmail}. Nothing was sent. Prepare a new draft.`,
    };
  }
  return { ok: true };
}

export type ProviderOutcome =
  | { status: "sent"; providerMessageId: string }
  | { status: "failed"; error: string }
  | { status: "uncertain"; error: string };

/**
 * Classify a Resend API result. A provider-accepted email is "sent" (queued
 * at the provider), never "delivered". 4xx errors are definite failures;
 * network errors, timeouts and 5xx responses are uncertain and must not be
 * retried blindly.
 */
export function classifyResendResult(result: {
  data?: { id?: string } | null;
  error?: { name?: string; statusCode?: number | null; message?: string } | null;
} | { thrown: true; message?: string }): ProviderOutcome {
  if ("thrown" in result) {
    return { status: "uncertain", error: (result.message ?? "network error").slice(0, 200) };
  }
  if (result.data?.id) return { status: "sent", providerMessageId: result.data.id };
  const error = result.error;
  const status = error?.statusCode ?? null;
  const message = `${error?.name ?? "error"}: ${error?.message ?? "unknown"}`.slice(0, 200);
  if (status !== null && status >= 400 && status < 500) {
    return { status: "failed", error: message };
  }
  return { status: "uncertain", error: message };
}

/** Map a Resend delivery webhook event type to an outbound status. */
export function deliveryStatusForEvent(
  eventType: string,
): "delivered" | "failed" | null {
  if (eventType === "email.delivered") return "delivered";
  if (
    eventType === "email.bounced" ||
    eventType === "email.failed" ||
    eventType === "email.complained"
  ) {
    return "failed";
  }
  return null;
}

export interface InvoiceEmailInput {
  businessName: string;
  customerName: string;
  invoiceNumber: string;
  total: string;
  dueDate: string; // MM/DD/YYYY
  paymentInstructions: string | null;
}

/** Subject and plain-text body for an invoice email. Deterministic. */
export function buildInvoiceEmail(input: InvoiceEmailInput): { subject: string; body: string } {
  const subject = `Invoice ${input.invoiceNumber} from ${input.businessName}`;
  const lines = [
    `Hi ${input.customerName},`,
    "",
    `Please find attached invoice ${input.invoiceNumber} for USD ${input.total}, due ${input.dueDate}.`,
  ];
  if (input.paymentInstructions?.trim()) {
    lines.push("", input.paymentInstructions.trim());
  }
  lines.push("", "Thank you,", input.businessName);
  return { subject, body: lines.join("\n") };
}
