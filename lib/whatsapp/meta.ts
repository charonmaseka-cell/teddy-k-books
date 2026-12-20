import "server-only";
import { isMetaMediaUrl } from "./meta-payload";

/** Largest receipt image accepted from WhatsApp media. */
export const MAX_RECEIPT_BYTES = 10 * 1024 * 1024;

/**
 * Meta WhatsApp Cloud API (Graph API) client. Server-only: the access token
 * and App secret never reach the browser. Credentials are read from
 * META_APP_SECRET, META_WHATSAPP_ACCESS_TOKEN and META_WHATSAPP_PHONE_NUMBER_ID.
 */
export const DEFAULT_META_GRAPH_VERSION = "v23.0";

export interface MetaConfig {
  appSecret: string;
  accessToken: string;
  phoneNumberId: string;
  graphVersion: string;
}

/** The token Meta must echo in hub.verify_token during the GET handshake. */
export function getMetaVerifyToken(): string | null {
  const token = process.env.META_WEBHOOK_VERIFY_TOKEN?.trim();
  return token ? token : null;
}

export function getMetaConfig(): MetaConfig | null {
  const appSecret = process.env.META_APP_SECRET?.trim();
  const accessToken = process.env.META_WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.META_WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (!appSecret || !accessToken || !phoneNumberId) return null;
  const configuredVersion = process.env.META_GRAPH_API_VERSION?.trim();
  const graphVersion =
    configuredVersion && /^v\d+\.\d+$/.test(configuredVersion)
      ? configuredVersion
      : DEFAULT_META_GRAPH_VERSION;
  return { appSecret, accessToken, phoneNumberId, graphVersion };
}

function graphUrl(version: string, path: string): string {
  return `https://graph.facebook.com/${version}/${path}`;
}

/**
 * Send a plain-text WhatsApp reply through the Cloud API. Free-form text is
 * delivered inside Meta's 24-hour customer service window; replies to an
 * owner's inbound message fall inside it.
 */
export async function sendMetaWhatsAppMessage(
  to: string,
  body: string,
): Promise<{ ok: true; sid: string | null } | { ok: false; error: string }> {
  const config = getMetaConfig();
  if (!config) return { ok: false, error: "Meta WhatsApp is not configured." };
  const digits = to.replace(/^whatsapp:/i, "").replace(/^\+/, "");
  if (!/^\d{7,15}$/.test(digits)) return { ok: false, error: "Invalid recipient number." };

  let response: Response;
  try {
    response = await fetch(graphUrl(config.graphVersion, `${config.phoneNumberId}/messages`), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: digits,
        type: "text",
        text: { body, preview_url: false },
      }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return { ok: false, error: "Couldn't reach Meta." };
  }

  const data = (await response.json().catch(() => null)) as {
    messages?: { id?: string }[];
    error?: { code?: number };
  } | null;
  if (!response.ok) {
    const code = data?.error?.code ? ` ${data.error.code}` : "";
    return { ok: false, error: `Meta send failed (${response.status}${code}).` };
  }
  const sid = typeof data?.messages?.[0]?.id === "string" ? data.messages[0].id : null;
  return { ok: true, sid };
}

/**
 * Download a receipt image from Meta with the access token.
 *
 * 1. GET /{media-id} returns a short-lived download URL and the declared type
 *    and size. The media id is validated before it is placed in the URL.
 * 2. Only Meta-hosted https URLs are accepted, because the token is sent as a
 *    Bearer header on the download request.
 * 3. The type and size are checked again on the download response before the
 *    bytes are returned.
 */
export async function downloadMetaMedia(
  mediaId: string,
  allowedImageTypes: (contentType: string) => boolean,
): Promise<{ ok: true; bytes: Uint8Array; contentType: string } | { ok: false; error: string }> {
  const config = getMetaConfig();
  if (!config) return { ok: false, error: "Meta WhatsApp is not configured." };
  if (!/^[A-Za-z0-9._-]{1,200}$/.test(mediaId)) return { ok: false, error: "Unexpected media id." };
  const auth = { Authorization: `Bearer ${config.accessToken}` };

  type MediaMetadata = { url?: unknown; mime_type?: unknown; file_size?: unknown };
  let metadata: MediaMetadata | null = null;
  try {
    const response = await fetch(graphUrl(config.graphVersion, encodeURIComponent(mediaId)), {
      headers: auth,
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) return { ok: false, error: `Media lookup failed (${response.status}).` };
    metadata = (await response.json().catch(() => null)) as MediaMetadata | null;
  } catch {
    return { ok: false, error: "Couldn't look up the media." };
  }

  const url = typeof metadata?.url === "string" ? metadata.url : "";
  if (!url || !isMetaMediaUrl(url)) return { ok: false, error: "Unexpected media URL." };

  const declaredType =
    typeof metadata?.mime_type === "string" ? metadata.mime_type.toLowerCase() : "";
  if (declaredType && !allowedImageTypes(declaredType)) {
    return { ok: false, error: "That attachment type isn't supported." };
  }
  if (typeof metadata?.file_size === "number" && metadata.file_size > MAX_RECEIPT_BYTES) {
    return { ok: false, error: "That file is larger than 10 MB." };
  }

  let response: Response;
  try {
    response = await fetch(url, { headers: auth, signal: AbortSignal.timeout(30_000) });
  } catch {
    return { ok: false, error: "Couldn't download the media." };
  }
  if (!response.ok) return { ok: false, error: `Media download failed (${response.status}).` };

  const contentType = (response.headers.get("content-type") ?? declaredType).toLowerCase();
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
