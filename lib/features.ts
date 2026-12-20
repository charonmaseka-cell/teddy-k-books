/**
 * Feature switches. Each is enabled only when the matching server env var is
 * exactly the lowercase string "true"; anything else (unset, "false", "TRUE")
 * keeps the feature off.
 *
 *   TKB_ENABLE_WHATSAPP=true             — Settings → WhatsApp, Meta webhook,
 *                                          invoice email drafts and Resend webhook
 *   TKB_ENABLE_PAY_STATEMENTS=true       — /pay-statements pages, creation and
 *                                          PDF download (independent of WhatsApp)
 *   TKB_ENABLE_PAY_STATEMENT_EMAIL=true  — pay-statement email draft, approval
 *                                          and send controls/actions (default off;
 *                                          the pay-statement flow is PDF-only)
 */
export function whatsappEnabled(): boolean {
  return process.env.TKB_ENABLE_WHATSAPP === "true";
}

export function payStatementsEnabled(): boolean {
  return process.env.TKB_ENABLE_PAY_STATEMENTS === "true";
}

export function payStatementEmailEnabled(): boolean {
  return process.env.TKB_ENABLE_PAY_STATEMENT_EMAIL === "true";
}
