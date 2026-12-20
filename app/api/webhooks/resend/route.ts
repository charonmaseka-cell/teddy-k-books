import { deliveryStatusForEvent } from "@/lib/email/approval";
import { verifySvixSignature } from "@/lib/email/svix";
import { payStatementEmailEnabled, whatsappEnabled } from "@/lib/features";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * POST /api/webhooks/resend — Resend delivery events (signed with Svix).
 * Updates outbound_emails (and its draft) to delivered or failed. Events are
 * idempotent: the same event applied twice leaves the same status.
 */
export async function POST(request: Request) {
  // Document email is only reachable when invoice email (WhatsApp flow) or
  // pay-statement email is enabled; the PDF-only pay-statement flow stays hidden.
  if (!whatsappEnabled() && !payStatementEmailEnabled()) {
    return new Response("Not found.", { status: 404 });
  }
  const secret = process.env.RESEND_WEBHOOK_SECRET?.trim();
  if (!secret) return new Response("Webhook not configured.", { status: 503 });

  const payload = await request.text();
  const valid = verifySvixSignature({
    secret,
    id: request.headers.get("svix-id"),
    timestamp: request.headers.get("svix-timestamp"),
    signatureHeader: request.headers.get("svix-signature"),
    payload,
  });
  if (!valid) return new Response("Invalid signature.", { status: 401 });

  let event: { type?: string; data?: { email_id?: string } };
  try {
    event = JSON.parse(payload);
  } catch {
    return new Response("Bad payload.", { status: 400 });
  }
  const type = event.type ?? "";
  const emailId = event.data?.email_id;
  const nextStatus = deliveryStatusForEvent(type);
  if (!nextStatus || !emailId) return new Response("ok", { status: 200 });

  const admin = createAdminClient();
  const { data: row } = await admin
    .from("outbound_emails")
    .select("id, draft_id, status")
    .eq("provider_message_id", emailId)
    .maybeSingle();
  if (!row) return new Response("ok", { status: 200 });

  // A delivered email stays delivered; a later event never downgrades it.
  if (row.status === "delivered" && nextStatus === "failed") {
    return new Response("ok", { status: 200 });
  }
  await admin
    .from("outbound_emails")
    .update({ status: nextStatus, error: nextStatus === "failed" ? type : null })
    .eq("id", row.id);
  if (row.draft_id) {
    await admin.from("email_drafts").update({ status: nextStatus }).eq("id", row.draft_id);
  }
  return new Response("ok", { status: 200 });
}
