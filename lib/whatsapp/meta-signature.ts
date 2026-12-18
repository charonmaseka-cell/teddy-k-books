/**
 * Meta WhatsApp Cloud API webhook verification helpers. Pure — no I/O.
 *
 * - GET subscription handshake: Meta sends hub.mode=subscribe,
 *   hub.verify_token and hub.challenge; the challenge is echoed only when the
 *   token matches META_WEBHOOK_VERIFY_TOKEN.
 * - POST webhooks: X-Hub-Signature-256 is "sha256=" + HMAC-SHA256 of the raw
 *   request body keyed with the Meta App secret (META_APP_SECRET). No bypass:
 *   a missing secret or header fails closed.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const META_SIGNATURE_PREFIX = "sha256=";

export function computeMetaSignature(appSecret: string, rawBody: string): string {
  const digest = createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  return `${META_SIGNATURE_PREFIX}${digest}`;
}

export function isValidMetaSignature(input: {
  appSecret: string | undefined;
  signature: string | null | undefined;
  rawBody: string;
}): boolean {
  const { appSecret, signature, rawBody } = input;
  if (!appSecret || !signature) return false;
  if (!signature.startsWith(META_SIGNATURE_PREFIX)) return false;
  const provided = signature.slice(META_SIGNATURE_PREFIX.length).trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(provided)) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  return timingSafeEqual(Buffer.from(provided, "hex"), Buffer.from(expected, "hex"));
}

/** Returns the challenge to echo, or null when the handshake must be refused. */
export function verifyMetaChallenge(input: {
  mode: string | null;
  token: string | null;
  challenge: string | null;
  expectedToken: string | undefined;
}): string | null {
  const { mode, token, challenge, expectedToken } = input;
  if (!expectedToken || !challenge || !token) return null;
  if (mode !== "subscribe") return null;
  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(expectedToken, "utf8");
  if (a.length !== b.length) return null;
  return timingSafeEqual(a, b) ? challenge : null;
}
