/**
 * Selects which WhatsApp provider the app uses. Pure — no I/O.
 *
 * WHATSAPP_PROVIDER=twilio | meta forces a provider (it must be configured).
 * When unset or unrecognised, Twilio is used if its settings are complete,
 * otherwise Meta — so existing Twilio deployments keep working unchanged.
 */
export type WhatsAppProvider = "twilio" | "meta";

export function selectWhatsAppProvider(input: {
  explicit?: string | null;
  twilioConfigured: boolean;
  metaConfigured: boolean;
}): WhatsAppProvider | null {
  const explicit = input.explicit?.trim().toLowerCase();
  if (explicit === "twilio") return input.twilioConfigured ? "twilio" : null;
  if (explicit === "meta") return input.metaConfigured ? "meta" : null;
  if (input.twilioConfigured) return "twilio";
  if (input.metaConfigured) return "meta";
  return null;
}
