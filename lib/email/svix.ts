/**
 * Resend delivery webhooks are signed with Svix. This verifies the
 * `svix-signature` header (HMAC-SHA256 over "<id>.<timestamp>.<payload>")
 * with a timestamp tolerance. Pure — no I/O.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export const SVIX_TOLERANCE_SECONDS = 5 * 60;

export function verifySvixSignature(input: {
  secret: string | undefined;
  id: string | null;
  timestamp: string | null;
  signatureHeader: string | null;
  payload: string;
  nowSeconds?: number;
  toleranceSeconds?: number;
}): boolean {
  const { secret, id, timestamp, signatureHeader, payload } = input;
  if (!secret || !id || !timestamp || !signatureHeader) return false;
  if (!secret.startsWith("whsec_")) return false;

  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) return false;
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  const tolerance = input.toleranceSeconds ?? SVIX_TOLERANCE_SECONDS;
  if (Math.abs(now - ts) > tolerance) return false;

  let key: Buffer;
  try {
    key = Buffer.from(secret.slice("whsec_".length), "base64");
  } catch {
    return false;
  }
  const expected = createHmac("sha256", key)
    .update(`${id}.${timestamp}.${payload}`)
    .digest();

  for (const part of signatureHeader.split(" ")) {
    const [version, value] = part.split(",");
    if (version !== "v1" || !value) continue;
    let candidate: Buffer;
    try {
      candidate = Buffer.from(value, "base64");
    } catch {
      continue;
    }
    if (candidate.length === expected.length && timingSafeEqual(candidate, expected)) {
      return true;
    }
  }
  return false;
}

/** Sign a payload the way Svix does — used by tests. */
export function signSvixPayload(secret: string, id: string, timestamp: string, payload: string): string {
  const key = Buffer.from(secret.slice("whsec_".length), "base64");
  const sig = createHmac("sha256", key).update(`${id}.${timestamp}.${payload}`).digest("base64");
  return `v1,${sig}`;
}
