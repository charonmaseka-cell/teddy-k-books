import { after } from "next/server";
import { whatsappEnabled } from "@/lib/features";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidTwilioSignature } from "@/lib/whatsapp/signature";
import { processInboundMessage, type InboundMedia } from "@/lib/whatsapp/processor";
import { getTwilioConfig } from "@/lib/whatsapp/twilio";

const EMPTY_TWIML = '<?xml version="1.0" encoding="UTF-8"?><Response></Response>';

function twiml() {
  return new Response(EMPTY_TWIML, {
    status: 200,
    headers: { "Content-Type": "text/xml; charset=utf-8" },
  });
}

/**
 * POST /api/webhooks/twilio/whatsapp — Twilio WhatsApp sandbox webhook.
 *
 * 1. Validates X-Twilio-Signature against TWILIO_WEBHOOK_URL (exact public
 *    HTTPS URL). No bypass: if Twilio is not configured the request is refused.
 * 2. Stores the message by Twilio MessageSid (unique). A repeated delivery is
 *    acknowledged and ignored, so no record or action is repeated.
 * 3. Acknowledges immediately with empty TwiML; extraction, document work and
 *    the WhatsApp reply run after the response via after().
 */
export async function POST(request: Request) {
  if (!whatsappEnabled()) return new Response("Not found.", { status: 404 });
  const config = getTwilioConfig();
  if (!config) {
    return new Response("Twilio is not configured.", { status: 503 });
  }

  const rawBody = await request.text();
  const params: Record<string, string> = {};
  for (const [key, value] of new URLSearchParams(rawBody)) params[key] = value;

  const signature = request.headers.get("x-twilio-signature");
  const valid = isValidTwilioSignature({
    authToken: config.authToken,
    signature,
    url: config.webhookUrl,
    params,
  });
  if (!valid) {
    return new Response("Invalid signature.", { status: 403 });
  }

  const messageSid = params.MessageSid;
  const from = params.From;
  if (!messageSid || !from) return twiml();

  const numMedia = Math.min(Number(params.NumMedia ?? "0") || 0, 5);
  const media: InboundMedia[] = [];
  for (let i = 0; i < numMedia; i++) {
    const url = params[`MediaUrl${i}`];
    const contentType = params[`MediaContentType${i}`] ?? "";
    if (url) media.push({ url, contentType });
  }
  const payload = {
    messageSid,
    from,
    to: params.To ?? "",
    body: params.Body ?? "",
    media,
  };

  let admin;
  try {
    admin = createAdminClient();
  } catch (error) {
    console.error("[twilio webhook] admin client unavailable", error instanceof Error ? error.message : "unknown");
    return new Response("Server not configured.", { status: 503 });
  }

  // Unique twilio_message_sid: repeated deliveries insert nothing.
  const { data: inserted, error: insertError } = await admin
    .from("whatsapp_messages")
    .upsert(
      {
        twilio_message_sid: messageSid,
        from_e164: from.replace(/^whatsapp:/i, ""),
        to_e164: (params.To ?? "").replace(/^whatsapp:/i, ""),
        body: payload.body,
        num_media: numMedia,
        status: "received",
      },
      { onConflict: "twilio_message_sid", ignoreDuplicates: true },
    )
    .select("id");

  if (insertError) {
    console.error("[twilio webhook] message insert failed", insertError.code);
    return new Response("Temporary error.", { status: 500 });
  }
  const messageId = inserted?.[0]?.id as string | undefined;
  if (!messageId) {
    // Already seen this MessageSid: acknowledge, do nothing.
    return twiml();
  }

  after(async () => {
    await processInboundMessage(admin, messageId, payload);
  });

  return twiml();
}
