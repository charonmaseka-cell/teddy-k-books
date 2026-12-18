import "server-only";
import { parseMoneyToCents } from "@/lib/invoices/money";
import { findFileDuplicate, findSimilarExpenses } from "@/lib/receipts/duplicates";
import { extractReceiptWithFireworks } from "@/lib/receipts/fireworks";
import { hashBytes } from "@/lib/receipts/hash";
import type { AdminClient } from "@/lib/supabase/admin";
import {
  HELP_REPLY,
  UNKNOWN_SENDER_REPLY,
  formatRef,
  parseCommand,
  refNumber,
  type WhatsAppCommand,
} from "./commands";
import {
  RECEIPT_DRAFT_TTL_MS,
  accessFailureReply,
  applyCorrection,
  categoryValue,
  checkDraftAccess,
  checkSave,
  formatReceiptSummary,
  isImageType,
  missingFields,
  type ReceiptDraftState,
} from "./policy";
import { downloadWhatsAppMedia, sendWhatsAppMessage } from "./provider";
import type { WhatsAppProvider } from "./provider-select";
import {
  handleCancelEmailDraft,
  handleEmailInvoiceCommand,
  handleSendInvoiceDraft,
} from "./invoice-email";
import { handlePreparePayStatement, handleSendPayStatementDraft } from "@/lib/payroll/email";

export interface InboundMedia {
  /** Twilio media URL. Absent for Meta (which uses a media id). */
  url?: string;
  /** Meta media id. Absent for Twilio. */
  id?: string;
  contentType: string;
}

export interface InboundPayload {
  messageSid: string;
  from: string;
  to: string;
  body: string;
  media: InboundMedia[];
  /** Provider the message arrived on; replies and media downloads use it. */
  provider?: WhatsAppProvider;
}

type DraftRow = {
  id: string;
  business_id: string;
  ref: string;
  status: ReceiptDraftState["status"];
  date: string | null;
  vendor: string | null;
  amount: string | number | null;
  currency: string;
  category: string;
  needs_clarification: boolean;
  duplicate_expense_id: string | null;
  duplicate_kind: "file" | "similar" | null;
  source_file: string | null;
  file_hash: string | null;
  media_path: string | null;
  media_type: string | null;
  expires_at: string;
};

function toDraftState(row: DraftRow): ReceiptDraftState {
  return {
    id: row.id,
    businessId: row.business_id,
    ref: row.ref,
    status: row.status,
    date: row.date,
    vendor: row.vendor,
    amount: row.amount === null ? null : String(row.amount),
    currency: row.currency,
    category: row.category,
    needsClarification: Boolean(row.needs_clarification),
    duplicateExpenseId: row.duplicate_expense_id,
    duplicateKind: row.duplicate_kind,
    expiresAt: row.expires_at,
  };
}

interface ExpenseRow {
  id: string;
  vendor: string;
  date: string;
  amount: string | number;
  file_hash: string | null;
}

async function loadExpenseRows(admin: AdminClient, businessId: string): Promise<ExpenseRow[]> {
  const { data } = await admin
    .from("expenses")
    .select("id, vendor, date, amount, file_hash")
    .eq("business_id", businessId)
    .eq("confirmed", true);
  return (data ?? []) as ExpenseRow[];
}

function findDuplicate(
  rows: ExpenseRow[],
  candidate: { fileHash: string | null; vendor: string | null; date: string | null; amount: string | null },
): { id: string; kind: "file" | "similar" } | null {
  if (candidate.fileHash) {
    const fileRow = findFileDuplicate(rows, candidate.fileHash);
    if (fileRow) return { id: fileRow.id, kind: "file" };
  }
  if (candidate.vendor && candidate.date && candidate.amount) {
    let cents: number;
    try {
      cents = parseMoneyToCents(candidate.amount);
    } catch {
      return null;
    }
    const matches = findSimilarExpenses(
      rows.map((row) => ({
        id: row.id,
        vendor: row.vendor,
        date: row.date,
        amountCents: parseMoneyToCents(String(row.amount)),
      })),
      { vendor: candidate.vendor, date: candidate.date, amountCents: cents },
    );
    if (matches[0]) return { id: matches[0].id, kind: "similar" };
  }
  return null;
}

/** Delete temp media and mark open drafts past their expiry as expired. */
export async function expireOldDrafts(admin: AdminClient, businessId: string, nowIso: string) {
  const { data } = await admin
    .from("receipt_drafts")
    .select("id, media_path")
    .eq("business_id", businessId)
    .eq("status", "open")
    .lte("expires_at", nowIso);
  for (const row of data ?? []) {
    if (row.media_path) {
      await admin.storage.from("receipts").remove([row.media_path as string]);
    }
    await admin
      .from("receipt_drafts")
      .update({ status: "expired", media_path: null })
      .eq("id", row.id)
      .eq("business_id", businessId)
      .eq("status", "open");
  }
}

async function nextDraftRef(
  admin: AdminClient,
  businessId: string,
  prefix: "R" | "I" | "P",
): Promise<string> {
  const { data } = await admin
    .from("receipt_drafts")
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

async function loadDraft(
  admin: AdminClient,
  businessId: string,
  ref: string,
): Promise<DraftRow | null> {
  // Scoped to the verified business: another business's draft is not found.
  const { data } = await admin
    .from("receipt_drafts")
    .select("*")
    .eq("business_id", businessId)
    .eq("ref", ref)
    .maybeSingle();
  return (data as DraftRow | null) ?? null;
}

async function handleReceiptPhoto(
  admin: AdminClient,
  businessId: string,
  payload: InboundPayload,
  nowIso: string,
): Promise<string> {
  const media = payload.media[0];
  if (!media || !isImageType(media.contentType)) {
    return "Send a receipt photo (JPG, PNG, WEBP or GIF, up to 10 MB) to start a draft.";
  }
  const download = await downloadWhatsAppMedia(
    media,
    payload.provider ?? "twilio",
    isImageType,
  );
  if (!download.ok) return `I couldn't use that photo: ${download.error}`;

  const fileHash = hashBytes(download.bytes);
  const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" }[
    download.contentType
  ] ?? "jpg";
  const mediaPath = `${businessId}/whatsapp-temp/${crypto.randomUUID()}.${ext}`;
  const { error: uploadError } = await admin.storage
    .from("receipts")
    .upload(mediaPath, download.bytes, { contentType: download.contentType, upsert: false });
  if (uploadError) {
    console.error("[whatsapp] receipt media upload failed", uploadError.message);
    return "I couldn't store that receipt photo. Please try again.";
  }

  let extraction;
  try {
    extraction = await extractReceiptWithFireworks({
      base64: Buffer.from(download.bytes).toString("base64"),
      mimeType: download.contentType,
    });
  } catch (error) {
    console.error("[whatsapp] receipt extraction failed", error instanceof Error ? error.message.slice(0, 120) : "unknown");
    await admin.storage.from("receipts").remove([mediaPath]);
    return "I couldn't read that receipt. Please try again with a clearer photo.";
  }

  // Never treat an unreadable amount or a non-USD currency as a USD expense.
  const currency = extraction.currency ?? (extraction.amount ? "UNKNOWN" : "USD");
  const needsClarification =
    !extraction.date || !extraction.vendor || !extraction.amount || currency !== "USD";

  const rows = await loadExpenseRows(admin, businessId);
  const duplicate = findDuplicate(rows, {
    fileHash,
    vendor: extraction.vendor,
    date: extraction.date,
    amount: extraction.amount,
  });

  const ref = await nextDraftRef(admin, businessId, "R");
  const expiresAt = new Date(Date.parse(nowIso) + RECEIPT_DRAFT_TTL_MS).toISOString();
  const { error: insertError } = await admin.from("receipt_drafts").insert({
    business_id: businessId,
    ref,
    status: "open",
    date: extraction.date,
    vendor: extraction.vendor,
    amount: extraction.amount,
    currency,
    category: extraction.category,
    needs_clarification: needsClarification,
    duplicate_expense_id: duplicate?.id ?? null,
    duplicate_kind: duplicate?.kind ?? null,
    source_file: "whatsapp-photo.jpg",
    file_hash: fileHash,
    media_path: mediaPath,
    media_type: download.contentType,
    expires_at: expiresAt,
  });
  if (insertError) {
    console.error("[whatsapp] receipt draft insert failed", insertError.message);
    await admin.storage.from("receipts").remove([mediaPath]);
    return "I couldn't prepare that receipt draft. Please try again.";
  }

  return formatReceiptSummary({
    id: "",
    businessId,
    ref,
    status: "open",
    date: extraction.date,
    vendor: extraction.vendor,
    amount: extraction.amount,
    currency,
    category: extraction.category,
    needsClarification,
    duplicateExpenseId: duplicate?.id ?? null,
    duplicateKind: duplicate?.kind ?? null,
    expiresAt,
  });
}

async function handleCorrect(
  admin: AdminClient,
  businessId: string,
  ref: string,
  field: Parameters<typeof applyCorrection>[0],
  value: string,
  nowIso: string,
): Promise<string> {
  const row = await loadDraft(admin, businessId, ref);
  if (!row) return accessFailureReply("not_found", ref);
  const draft = toDraftState(row);
  const access = checkDraftAccess(draft, businessId, nowIso);
  if (access !== "ok") return accessFailureReply(access, ref);

  const result = applyCorrection(field, value);
  if (!result.ok) return `${ref}: ${result.error}`;

  const updated: ReceiptDraftState = { ...draft, ...result.patch };
  // Re-run the duplicate check on the corrected values.
  const rows = await loadExpenseRows(admin, businessId);
  const duplicate = findDuplicate(rows, {
    fileHash: field === "vendor" || field === "date" || field === "amount" ? null : row.file_hash,
    vendor: updated.vendor,
    date: updated.date,
    amount: updated.amount,
  });
  updated.duplicateExpenseId = duplicate?.id ?? null;
  updated.duplicateKind = duplicate?.kind ?? null;

  const { error } = await admin
    .from("receipt_drafts")
    .update({
      date: updated.date,
      vendor: updated.vendor,
      amount: updated.amount,
      currency: updated.currency,
      category: updated.category,
      needs_clarification: updated.needsClarification || missingFields(updated).length > 0,
      duplicate_expense_id: updated.duplicateExpenseId,
      duplicate_kind: updated.duplicateKind,
    })
    .eq("id", row.id)
    .eq("business_id", businessId);
  if (error) {
    console.error("[whatsapp] draft correction failed", error.message);
    return "I couldn't update that draft. Please try again.";
  }
  return formatReceiptSummary(updated);
}

async function handleSave(
  admin: AdminClient,
  businessId: string,
  ref: string,
  choice: "link" | "keep" | null,
  nowIso: string,
): Promise<string> {
  const row = await loadDraft(admin, businessId, ref);
  if (!row) return accessFailureReply("not_found", ref);
  const draft = toDraftState(row);
  const access = checkDraftAccess(draft, businessId, nowIso);
  if (access === "expired") {
    if (row.media_path) await admin.storage.from("receipts").remove([row.media_path]);
    await admin
      .from("receipt_drafts")
      .update({ status: "expired", media_path: null })
      .eq("id", row.id)
      .eq("business_id", businessId);
    return accessFailureReply("expired", ref);
  }
  if (access !== "ok") return accessFailureReply(access, ref);

  const check = checkSave(draft, choice, nowIso);
  if (!check.ok) return check.reply;

  const { data: inserted, error: insertError } = await admin
    .from("expenses")
    .insert({
      business_id: businessId,
      date: draft.date,
      vendor: draft.vendor,
      amount: draft.amount,
      category: categoryValue(draft.category),
      source_file: row.source_file,
      file_hash: row.file_hash,
      extracted_by_ai: true,
      confirmed: true,
      linked_expense_id: check.linkedExpenseId,
      receipt_path: row.media_path,
    })
    .select("id")
    .single();
  if (insertError || !inserted) {
    console.error("[whatsapp] expense insert failed", insertError?.message);
    return "I couldn't save that expense. Please try again.";
  }

  await admin
    .from("receipt_drafts")
    .update({ status: "saved", saved_expense_id: inserted.id })
    .eq("id", row.id)
    .eq("business_id", businessId);

  return `Saved ${ref}: ${draft.vendor}, ${draft.date}, USD ${draft.amount} as ${draft.category.replace(/_/g, " ")}. It's in Expenses and on your dashboard.`;
}

async function handleCancel(
  admin: AdminClient,
  businessId: string,
  ref: string,
  nowIso: string,
): Promise<string> {
  const row = await loadDraft(admin, businessId, ref);
  if (!row) return accessFailureReply("not_found", ref);
  const draft = toDraftState(row);
  const access = checkDraftAccess(draft, businessId, nowIso);
  if (access !== "ok") return accessFailureReply(access, ref);
  if (row.media_path) await admin.storage.from("receipts").remove([row.media_path]);
  await admin
    .from("receipt_drafts")
    .update({ status: "cancelled", media_path: null })
    .eq("id", row.id)
    .eq("business_id", businessId);
  return `Cancelled ${ref}. Nothing was saved.`;
}

async function tryLink(
  admin: AdminClient,
  phone: string,
  code: string,
  nowIso: string,
): Promise<string> {
  const { data: codeRow } = await admin
    .from("whatsapp_link_codes")
    .select("id, business_id, expires_at, used_at")
    .eq("code", code)
    .eq("phone_e164", phone)
    .is("used_at", null)
    .gt("expires_at", nowIso)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!codeRow) {
    return "That link code is invalid or has expired. Create a new code in Teddy K Books → Settings → WhatsApp, then send LINK <code> from this number.";
  }
  // One active business per number and one active number per business.
  await admin
    .from("whatsapp_links")
    .update({ status: "revoked", revoked_at: nowIso })
    .eq("phone_e164", phone)
    .eq("status", "active");
  await admin
    .from("whatsapp_links")
    .update({ status: "revoked", revoked_at: nowIso })
    .eq("business_id", codeRow.business_id)
    .eq("status", "active");
  const { error } = await admin.from("whatsapp_links").insert({
    business_id: codeRow.business_id,
    phone_e164: phone,
    status: "active",
  });
  if (error) {
    console.error("[whatsapp] link insert failed", error.message);
    return "I couldn't link this number. Please try again.";
  }
  await admin
    .from("whatsapp_link_codes")
    .update({ used_at: nowIso })
    .eq("id", codeRow.id);
  const { data: business } = await admin
    .from("businesses")
    .select("name")
    .eq("id", codeRow.business_id)
    .maybeSingle();
  return `Linked to ${(business?.name as string) ?? "your business"}. Send a receipt photo to start a draft, or send HELP for commands.`;
}

async function dispatchCommand(
  admin: AdminClient,
  businessId: string,
  command: WhatsAppCommand,
  payload: InboundPayload,
  nowIso: string,
): Promise<string> {
  switch (command.kind) {
    case "help":
      return HELP_REPLY;
    case "correct":
      return handleCorrect(admin, businessId, command.ref, command.field, command.value, nowIso);
    case "save":
      return handleSave(admin, businessId, command.ref, command.choice, nowIso);
    case "cancel":
      if (command.ref.startsWith("R-")) {
        return handleCancel(admin, businessId, command.ref, nowIso);
      }
      return handleCancelEmailDraft(admin, businessId, command.ref, nowIso);
    case "send":
      if (command.ref.startsWith("I-")) {
        return handleSendInvoiceDraft(admin, businessId, command.ref, nowIso);
      }
      if (command.ref.startsWith("P-")) {
        return handleSendPayStatementDraft(admin, businessId, command.ref, nowIso);
      }
      return "That command isn't available yet.";
    case "email_invoice":
      return handleEmailInvoiceCommand(
        admin,
        businessId,
        command.invoiceNumber,
        command.customerName,
        nowIso,
      );
    case "prepare_pay":
      return handlePreparePayStatement(
        admin,
        businessId,
        command.employeeName,
        command.month,
        nowIso,
      );
    case "link":
      return "This number is already linked. Send HELP for commands.";
    case "unknown":
      return `I didn't understand that. Send a receipt photo, or send HELP for commands.`;
  }
  return HELP_REPLY;
}

/**
 * Process one stored inbound WhatsApp message. Called after the webhook has
 * responded (Next.js after()), or directly from tests.
 */
export async function processInboundMessage(
  admin: AdminClient,
  messageId: string,
  payload: InboundPayload,
  nowIso: string = new Date().toISOString(),
): Promise<void> {
  const provider = payload.provider ?? "twilio";
  const finish = async (
    status: "done" | "ignored" | "failed",
    businessId: string | null,
    replyText: string | null,
    error: string | null = null,
    replyMessageId: string | null = null,
  ) => {
    const update: Record<string, unknown> = {
      status,
      business_id: businessId,
      reply_text: replyText,
      error,
      processed_at: new Date().toISOString(),
    };
    // Meta delivery statuses are tracked against the outbound reply id.
    if (provider === "meta" && replyMessageId) {
      update.reply_message_id = replyMessageId;
      update.reply_status = "sent";
    }
    await admin.from("whatsapp_messages").update(update).eq("id", messageId);
  };

  try {
    await admin.from("whatsapp_messages").update({ status: "processing" }).eq("id", messageId);

    const command = parseCommand(payload.body);
    const { data: link } = await admin
      .from("whatsapp_links")
      .select("business_id")
      .eq("phone_e164", payload.from)
      .eq("status", "active")
      .maybeSingle();

    let reply: string;
    let businessId: string | null = null;

    if (!link) {
      reply =
        command.kind === "link"
          ? await tryLink(admin, payload.from, command.code, nowIso)
          : UNKNOWN_SENDER_REPLY;
    } else {
      businessId = link.business_id as string;
      await expireOldDrafts(admin, businessId, nowIso);
      if (payload.media.length > 0) {
        reply = await handleReceiptPhoto(admin, businessId, payload, nowIso);
      } else {
        reply = await dispatchCommand(admin, businessId, command, payload, nowIso);
      }
    }

    const sent = await sendWhatsAppMessage(payload.from, reply, provider);
    if (!sent.ok) {
      await finish("failed", businessId, reply, `reply failed: ${sent.error}`.slice(0, 300));
      return;
    }
    await finish("done", businessId, reply, null, sent.sid);
  } catch (error) {
    console.error("[whatsapp] processing failed", error instanceof Error ? error.message.slice(0, 120) : "unknown");
    await finish("failed", null, null, "processing error");
  }
}

