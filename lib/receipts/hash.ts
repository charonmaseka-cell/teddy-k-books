import { createHash } from "node:crypto";

/** SHA-256 hex digest of an uploaded receipt file. */
export function hashBytes(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}
