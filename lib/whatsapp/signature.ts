/**
 * Twilio request signature validation (X-Twilio-Signature) using the official
 * SDK. Pure wrapper — the URL must be the exact public HTTPS URL Twilio
 * called (TWILIO_WEBHOOK_URL). No bypass for local testing.
 */
import twilio from "twilio";

export function isValidTwilioSignature(input: {
  authToken: string | undefined;
  signature: string | null;
  url: string | undefined;
  params: Record<string, string>;
}): boolean {
  const { authToken, signature, url, params } = input;
  if (!authToken || !signature || !url) return false;
  try {
    return twilio.validateRequest(authToken, signature, url, params);
  } catch {
    return false;
  }
}
