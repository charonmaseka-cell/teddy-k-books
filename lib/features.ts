/**
 * Feature switches for scope additions that are not ready for the public
 * deployment. Both default to OFF: the UI, routes and webhooks stay hidden
 * unless the matching server env var is exactly "true".
 *
 *   TKB_ENABLE_WHATSAPP=true        — Settings → WhatsApp, Twilio webhook,
 *                                     invoice email drafts and Resend webhook
 *   TKB_ENABLE_PAY_STATEMENTS=true  — /pay-statements pages and PDF
 */
export function whatsappEnabled(): boolean {
  return process.env.TKB_ENABLE_WHATSAPP === "true";
}

export function payStatementsEnabled(): boolean {
  return process.env.TKB_ENABLE_PAY_STATEMENTS === "true";
}
