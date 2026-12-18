import "server-only";
import { downloadMetaMedia, getMetaConfig, sendMetaWhatsAppMessage } from "./meta";
import { selectWhatsAppProvider, type WhatsAppProvider } from "./provider-select";
import {
  downloadTwilioMedia,
  getTwilioConfig,
  sendWhatsAppMessage as sendTwilioMessage,
} from "./twilio";

export type { WhatsAppProvider };

/** The provider selected by WHATSAPP_PROVIDER (or auto-detected), if configured. */
export function getConfiguredWhatsAppProvider(): WhatsAppProvider | null {
  return selectWhatsAppProvider({
    explicit: process.env.WHATSAPP_PROVIDER,
    twilioConfigured: getTwilioConfig() !== null,
    metaConfigured: getMetaConfig() !== null,
  });
}

/** Send a WhatsApp text message through the selected provider. */
export async function sendWhatsAppMessage(
  to: string,
  body: string,
  provider: WhatsAppProvider | null = getConfiguredWhatsAppProvider(),
): Promise<{ ok: true; sid: string | null } | { ok: false; error: string }> {
  if (provider === "meta") return sendMetaWhatsAppMessage(to, body);
  if (provider === "twilio") return sendTwilioMessage(to, body);
  return { ok: false, error: "WhatsApp is not configured." };
}

/** Download inbound receipt media through the provider it arrived on. */
export async function downloadWhatsAppMedia(
  media: { url?: string; id?: string; contentType: string },
  provider: WhatsAppProvider,
  allowedImageTypes: (contentType: string) => boolean,
): Promise<{ ok: true; bytes: Uint8Array; contentType: string } | { ok: false; error: string }> {
  if (provider === "meta") {
    if (!media.id) return { ok: false, error: "Unexpected media reference." };
    return downloadMetaMedia(media.id, allowedImageTypes);
  }
  if (!media.url) return { ok: false, error: "Unexpected media reference." };
  return downloadTwilioMedia(media.url, allowedImageTypes);
}
