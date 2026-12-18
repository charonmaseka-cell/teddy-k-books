import { after } from "next/server";
import { whatsappEnabled } from "@/lib/features";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMetaConfig, getMetaVerifyToken } from "@/lib/whatsapp/meta";
import { isValidMetaSignature, verifyMetaChallenge } from "@/lib/whatsapp/meta-signature";
import { parseMetaWebhook } from "@/lib/whatsapp/meta-payload";
import { applyMetaStatuses } from "@/lib/whatsapp/meta-status";
import { processInboundMessage, type InboundPayload } from "@/lib/whatsapp/processor";

function text(body: string, status: number) {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

/**
 * GET /api/webhooks/meta/whatsapp — Meta webhook verification handshake.
 * Echoes hub.challenge as plain text only when hub.mode is "subscribe" and
 * hub.verify_token matches META_WEBHOOK_VERIFY_TOKEN. No bypass.
 */
export async function GET(request: Request) {
  if (!whatsappEnabled()) return text("Not found.", 404);
  const expectedToken = getMetaVerifyToken();
  if (!expectedToken) return text("Meta WhatsApp is not configured.", 503);

  const url = new URL(request.url);
  const challenge = verifyMetaChallenge({
    mode: url.searchParams.get("hub.mode"),
    token: url.searchParams.get("hub.verify_token"),
    challenge: url.searchParams.get("hub.challenge"),
    expectedToken,
  });
  if (challenge === null) return text("Forbidden.", 403);
  return text(challenge, 200);
}

/**
 * POST /api/webhooks/meta/whatsapp — Meta WhatsApp Cloud API webhook.
 *
 * 1. Validates X-Hub-Signature-256 (HMAC-SHA256 of the raw body with
 *    META_APP_SECRET) before reading the payload. Refused when not configured.
 * 2. Stores each inbound message by unique Meta message id. A repeated
 *    delivery inserts nothing and is acknowledged, so no action is repeated.
 * 3. Records delivery statuses (sent / delivered / read / failed) without
 *    downgrading a later status.
 * 4. Acknowledges immediately and runs the existing owner-linked receipt and
 *    approval workflows after the response via after().
 */
export async function POST(request: Request) {
  if (!whatsappEnabled()) return text("Not found.", 404);
  const config = getMetaConfig();
  if (!config) return text("Meta WhatsApp is not configured.", 503);

  const rawBody = await request.text();
  const valid = isValidMetaSignature({
    appSecret: config.appSecret,
    signature: request.headers.get("x-hub-signature-256"),
    rawBody,
  });
  if (!valid) return text("Invalid signature.", 403);

  let parsed;
  try {
    parsed = parseMetaWebhook(JSON.parse(rawBody));
  } catch {
    return text("Invalid payload.", 400);
  }

  // Status-only or unknown events: acknowledge without touching the database.
  if (parsed.messages.length === 0 && parsed.statuses.length === 0) {
    return text("EVENT_RECEIVED", 200);
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch (error) {
    console.error(
      "[meta webhook] admin client unavailable",
      error instanceof Error ? error.message : "unknown",
    );
    return text("Server not configured.", 503);
  }

  const queued: { messageId: string; payload: InboundPayload }[] = [];
  for (const message of parsed.messages) {
    const payload: InboundPayload = {
      messageSid: message.messageId,
      from: message.from,
      to: message.to,
      body: message.body,
      media: message.media.map((item) => ({ id: item.id, contentType: item.contentType })),
      provider: "meta",
    };

    // Unique meta_message_id: repeated deliveries insert nothing.
    const { data: inserted, error: insertError } = await admin
      .from("whatsapp_messages")
      .upsert(
        {
          twilio_message_sid: null,
          meta_message_id: message.messageId,
          provider: "meta",
          from_e164: message.from,
          to_e164: message.to || null,
          body: message.body,
          num_media: message.media.length,
          status: "received",
        },
        { onConflict: "meta_message_id", ignoreDuplicates: true },
      )
      .select("id");

    if (insertError) {
      console.error("[meta webhook] message insert failed", insertError.code);
      return text("Temporary error.", 500);
    }
    const messageId = inserted?.[0]?.id as string | undefined;
    if (messageId) queued.push({ messageId, payload });
  }

  if (parsed.statuses.length > 0) {
    try {
      await applyMetaStatuses(admin, parsed.statuses);
    } catch (error) {
      console.error(
        "[meta webhook] status handling failed",
        error instanceof Error ? error.message.slice(0, 120) : "unknown",
      );
    }
  }

  if (queued.length > 0) {
    after(async () => {
      for (const item of queued) {
        await processInboundMessage(admin, item.messageId, item.payload);
      }
    });
  }

  return text("EVENT_RECEIVED", 200);
}
