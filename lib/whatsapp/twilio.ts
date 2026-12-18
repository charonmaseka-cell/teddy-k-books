import "server-only";
import twilio from "twilio";
import { MAX_RECEIPT_BYTES } from "./limits";

export { MAX_RECEIPT_BYTES };

export interface TwilioConfig {
  accountSid: string;
  authToken: string;
  from: string; // whatsapp:+14155238886
  webhookUrl: string;
}

export function getTwilioConfig(): TwilioConfig | null {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_WHATSAPP_FROM?.trim();
  const webhookUrl = process.env.TWILIO_WEBHOOK_URL?.trim();
  if (!accountSid || !authToken || !from || !webhookUrl) return null;
  return { accountSid, authToken, from, webhookUrl };
}

/** The public sandbox number without the "whatsapp:" prefix, for display. */
export function displayWhatsAppNumber(from: string | undefined): string | null {
  if (!from) return null;
  return from.replace(/^whatsapp:/i, "");
}

export async function sendWhatsAppMessage(
  to: string,
  body: string,
): Promise<{ ok: true; sid: string | null } | { ok: false; error: string }> {
  const config = getTwilioConfig();
  if (!config) return { ok: false, error: "Twilio is not configured." };
  try {
    const client = twilio(config.accountSid, config.authToken);
    const message = await client.messages.create({
      from: config.from,
      to: to.startsWith("whatsapp:") ? to : `whatsapp:${to}`,
      body,
    });
    return { ok: true, sid: message.sid ?? null };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { ok: false, error: detail };
  }
}

function isTwilioMediaUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname === "api.twilio.com";
  } catch {
    return false;
  }
}

/**
 * Download a Twilio-hosted media file with account credentials. Only
 * https://api.twilio.com URLs are accepted, and the type and size are checked
 * before the bytes are returned.
 */
export async function downloadTwilioMedia(
  url: string,
  allowedImageTypes: (contentType: string) => boolean,
): Promise<{ ok: true; bytes: Uint8Array; contentType: string } | { ok: false; error: string }> {
  const config = getTwilioConfig();
  if (!config) return { ok: false, error: "Twilio is not configured." };
  if (!isTwilioMediaUrl(url)) return { ok: false, error: "Unexpected media URL." };

  const auth = Buffer.from(`${config.accountSid}:${config.authToken}`).toString("base64");
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Authorization: `Basic ${auth}` },
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    return { ok: false, error: "Couldn't download the media." };
  }
  if (!response.ok) return { ok: false, error: `Media download failed (${response.status}).` };

  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  if (!allowedImageTypes(contentType)) {
    return { ok: false, error: "That attachment type isn't supported." };
  }
  const lengthHeader = Number(response.headers.get("content-length") ?? "0");
  if (lengthHeader > MAX_RECEIPT_BYTES) return { ok: false, error: "That file is larger than 10 MB." };

  const buffer = new Uint8Array(await response.arrayBuffer());
  if (buffer.byteLength > MAX_RECEIPT_BYTES) {
    return { ok: false, error: "That file is larger than 10 MB." };
  }
  if (buffer.byteLength === 0) return { ok: false, error: "The media file was empty." };
  return { ok: true, bytes: buffer, contentType: contentType.split(";")[0].trim() };
}
