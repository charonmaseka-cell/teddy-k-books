/**
 * Parsing and normalising for Meta WhatsApp Cloud API webhooks. Pure — no I/O.
 * The webhook body is untrusted input: every field is type-checked and
 * malformed entries are dropped rather than guessed at.
 */
import { normalizePhoneE164 } from "./commands";

export type MetaStatusKind = "sent" | "delivered" | "read" | "failed";

export interface MetaInboundMedia {
  id: string;
  contentType: string;
}

export interface MetaInboundMessage {
  /** Meta message id (wamid...), unique per inbound message. */
  messageId: string;
  /** Sender in E.164 (+1...). */
  from: string;
  /** Business display number in E.164, or "" when Meta did not send one. */
  to: string;
  body: string;
  media: MetaInboundMedia[];
  timestamp: string | null;
}

export interface MetaStatusUpdate {
  messageId: string;
  status: MetaStatusKind;
  recipient: string | null;
  error: string | null;
  timestamp: string | null;
}

export interface ParsedMetaWebhook {
  messages: MetaInboundMessage[];
  statuses: MetaStatusUpdate[];
}

const STATUS_KINDS: readonly MetaStatusKind[] = ["sent", "delivered", "read", "failed"];
const MAX_MEDIA_PER_MESSAGE = 5;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function unixToIso(value: unknown): string | null {
  const raw = asString(value) ?? (typeof value === "number" ? String(value) : null);
  if (!raw || !/^\d{9,13}$/.test(raw)) return null;
  const ms = raw.length >= 12 ? Number(raw) : Number(raw) * 1000;
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * Only Meta-hosted media URLs are accepted. The access token is sent as a
 * Bearer header when downloading, so the host is checked before any request.
 */
export function isMetaMediaUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === "lookaside.fbsbx.com" ||
      host.endsWith(".fbsbx.com") ||
      host.endsWith(".facebook.com")
    );
  } catch {
    return false;
  }
}

/**
 * Delivery statuses only move forward (sent → delivered → read). A failed
 * status is terminal unless the message was already read. Returns the new
 * status, or null when the stored status should stay as it is.
 */
export function nextReplyStatus(
  current: string | null,
  incoming: MetaStatusKind,
): MetaStatusKind | null {
  if (current === "failed" || current === "read") return null;
  if (incoming === "failed") return "failed";
  const rank: Record<Exclude<MetaStatusKind, "failed">, number> = {
    sent: 1,
    delivered: 2,
    read: 3,
  };
  const currentRank =
    current && current in rank ? rank[current as Exclude<MetaStatusKind, "failed">] : 0;
  return rank[incoming] > currentRank ? incoming : null;
}

function parseMessage(raw: unknown, businessPhone: string): MetaInboundMessage | null {
  const message = asRecord(raw);
  if (!message) return null;
  const messageId = asString(message.id);
  const fromRaw = asString(message.from);
  if (!messageId || !fromRaw) return null;
  const from = normalizePhoneE164(fromRaw);
  if (!from) return null;

  const type = asString(message.type);
  let body = "";
  const media: MetaInboundMedia[] = [];

  if (type === "text") {
    body = asString(asRecord(message.text)?.body) ?? "";
  } else if (type === "image") {
    const image = asRecord(message.image);
    const id = asString(image?.id);
    if (id) {
      media.push({ id, contentType: (asString(image?.mime_type) ?? "").toLowerCase() });
    }
    body = asString(image?.caption) ?? "";
  } else if (type === "document") {
    const document = asRecord(message.document);
    const id = asString(document?.id);
    const mime = (asString(document?.mime_type) ?? "").toLowerCase();
    // Documents are only accepted as receipt photos.
    if (id && mime.startsWith("image/")) {
      media.push({ id, contentType: mime });
    }
    body = asString(document?.caption) ?? "";
  } else if (type === "button") {
    body = asString(asRecord(message.button)?.text) ?? "";
  }

  return {
    messageId,
    from,
    to: businessPhone,
    body,
    media: media.slice(0, MAX_MEDIA_PER_MESSAGE),
    timestamp: unixToIso(message.timestamp),
  };
}

function parseStatus(raw: unknown): MetaStatusUpdate | null {
  const status = asRecord(raw);
  if (!status) return null;
  const messageId = asString(status.id);
  const kind = asString(status.status) as MetaStatusKind | null;
  if (!messageId || !kind || !STATUS_KINDS.includes(kind)) return null;
  const recipientRaw = asString(status.recipient_id);
  const recipient = recipientRaw ? normalizePhoneE164(recipientRaw) : null;
  let error: string | null = null;
  if (Array.isArray(status.errors) && status.errors.length > 0) {
    const first = asRecord(status.errors[0]);
    const title = asString(first?.title);
    const code = first?.code !== undefined ? String(first.code) : null;
    if (title || code) error = [code, title].filter(Boolean).join(": ").slice(0, 300);
  }
  return {
    messageId,
    status: kind,
    recipient,
    error,
    timestamp: unixToIso(status.timestamp),
  };
}

/** Parse a Meta webhook payload into inbound messages and status updates. */
export function parseMetaWebhook(payload: unknown): ParsedMetaWebhook {
  const messages: MetaInboundMessage[] = [];
  const statuses: MetaStatusUpdate[] = [];
  const root = asRecord(payload);
  if (!root || root.object !== "whatsapp_business_account") return { messages, statuses };
  if (!Array.isArray(root.entry)) return { messages, statuses };

  for (const entryRaw of root.entry) {
    const entry = asRecord(entryRaw);
    if (!entry || !Array.isArray(entry.changes)) continue;
    for (const changeRaw of entry.changes) {
      const change = asRecord(changeRaw);
      if (!change || change.field !== "messages") continue;
      const value = asRecord(change.value);
      if (!value) continue;
      const metadata = asRecord(value.metadata);
      const businessPhone = normalizePhoneE164(asString(metadata?.display_phone_number) ?? "") ?? "";

      if (Array.isArray(value.messages)) {
        for (const messageRaw of value.messages) {
          const message = parseMessage(messageRaw, businessPhone);
          if (message) messages.push(message);
        }
      }
      if (Array.isArray(value.statuses)) {
        for (const statusRaw of value.statuses) {
          const status = parseStatus(statusRaw);
          if (status) statuses.push(status);
        }
      }
    }
  }

  return { messages, statuses };
}
