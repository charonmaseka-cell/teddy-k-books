import { describe, expect, it } from "vitest";
import {
  computeMetaSignature,
  isValidMetaSignature,
  verifyMetaChallenge,
} from "./meta-signature";
import {
  isMetaMediaUrl,
  nextReplyStatus,
  parseMetaWebhook,
} from "./meta-payload";
import { selectWhatsAppProvider } from "./provider-select";

describe("Meta webhook verification handshake", () => {
  const token = "test-verify-token";

  it("echoes the challenge for subscribe with the matching token", () => {
    expect(
      verifyMetaChallenge({
        mode: "subscribe",
        token,
        challenge: "1158201444",
        expectedToken: token,
      }),
    ).toBe("1158201444");
  });

  it("refuses wrong token, wrong mode, missing values or missing config", () => {
    const base = { mode: "subscribe", token, challenge: "123", expectedToken: token };
    expect(verifyMetaChallenge({ ...base, token: "wrong" })).toBeNull();
    expect(verifyMetaChallenge({ ...base, token: "wrong-token-length" })).toBeNull();
    expect(verifyMetaChallenge({ ...base, mode: "unsubscribe" })).toBeNull();
    expect(verifyMetaChallenge({ ...base, mode: null })).toBeNull();
    expect(verifyMetaChallenge({ ...base, challenge: null })).toBeNull();
    expect(verifyMetaChallenge({ ...base, expectedToken: undefined })).toBeNull();
    expect(verifyMetaChallenge({ ...base, expectedToken: "" })).toBeNull();
  });
});

describe("Meta X-Hub-Signature-256 validation", () => {
  const appSecret = "test-app-secret";
  const rawBody = JSON.stringify({ object: "whatsapp_business_account", entry: [] });
  const good = computeMetaSignature(appSecret, rawBody);

  it("accepts the signature for the exact raw body and secret", () => {
    expect(good.startsWith("sha256=")).toBe(true);
    expect(isValidMetaSignature({ appSecret, signature: good, rawBody })).toBe(true);
  });

  it("rejects tampered bodies, wrong secrets, bad prefixes and missing values", () => {
    expect(
      isValidMetaSignature({ appSecret, signature: good, rawBody: rawBody + " " }),
    ).toBe(false);
    expect(
      isValidMetaSignature({ appSecret: "other-secret", signature: good, rawBody }),
    ).toBe(false);
    expect(
      isValidMetaSignature({ appSecret, signature: good.slice("sha256=".length), rawBody }),
    ).toBe(false);
    expect(isValidMetaSignature({ appSecret, signature: "sha256=zzzz", rawBody })).toBe(false);
    expect(isValidMetaSignature({ appSecret, signature: null, rawBody })).toBe(false);
    expect(isValidMetaSignature({ appSecret: undefined, signature: good, rawBody })).toBe(false);
    expect(isValidMetaSignature({ appSecret: "", signature: good, rawBody })).toBe(false);
  });
});

describe("Meta webhook payload parsing", () => {
  const envelope = (value: Record<string, unknown>) => ({
    object: "whatsapp_business_account",
    entry: [{ id: "WABA_ID", changes: [{ field: "messages", value }] }],
  });
  const metadata = { display_phone_number: "15125550199", phone_number_id: "PHONE_ID" };

  it("parses a text message into an E.164 sender and body", () => {
    const parsed = parseMetaWebhook(
      envelope({
        messaging_product: "whatsapp",
        metadata,
        messages: [
          {
            from: "15125550100",
            id: "wamid.TEXT1",
            timestamp: "1766000000",
            type: "text",
            text: { body: "SAVE R-014" },
          },
        ],
      }),
    );
    expect(parsed.statuses).toEqual([]);
    expect(parsed.messages).toEqual([
      {
        messageId: "wamid.TEXT1",
        from: "+15125550100",
        to: "+15125550199",
        body: "SAVE R-014",
        media: [],
        timestamp: "2025-12-17T19:33:20.000Z",
      },
    ]);
  });

  it("parses an image message into a media id and content type", () => {
    const parsed = parseMetaWebhook(
      envelope({
        metadata,
        messages: [
          {
            from: "15125550100",
            id: "wamid.IMG1",
            timestamp: "1766000000",
            type: "image",
            image: { id: "MEDIA_1", mime_type: "image/jpeg", sha256: "abc" },
          },
        ],
      }),
    );
    expect(parsed.messages[0]?.media).toEqual([{ id: "MEDIA_1", contentType: "image/jpeg" }]);
  });

  it("ignores non-image documents and malformed messages", () => {
    const parsed = parseMetaWebhook(
      envelope({
        metadata,
        messages: [
          {
            from: "15125550100",
            id: "wamid.DOC1",
            type: "document",
            document: { id: "MEDIA_2", mime_type: "application/pdf" },
          },
          { from: "not-a-phone", id: "wamid.BAD", type: "text", text: { body: "hi" } },
          { type: "text", text: { body: "no id" } },
          { from: "15125550100", id: "wamid.UNKNOWN", type: "location" },
        ],
      }),
    );
    expect(parsed.messages).toHaveLength(2);
    expect(parsed.messages[0]).toMatchObject({ messageId: "wamid.DOC1", media: [] });
    expect(parsed.messages[1]).toMatchObject({ messageId: "wamid.UNKNOWN", body: "" });
  });

  it("parses delivery statuses including failures", () => {
    const parsed = parseMetaWebhook(
      envelope({
        metadata,
        statuses: [
          { id: "wamid.OUT1", status: "delivered", recipient_id: "15125550100", timestamp: "1766000060" },
          { id: "wamid.OUT2", status: "read", recipient_id: "15125550100", timestamp: "1766000090" },
          {
            id: "wamid.OUT3",
            status: "failed",
            recipient_id: "15125550100",
            timestamp: "1766000100",
            errors: [{ code: 131047, title: "Message undeliverable" }],
          },
          { id: "wamid.OUT4", status: "deleted", recipient_id: "15125550100" },
        ],
      }),
    );
    expect(parsed.messages).toEqual([]);
    expect(parsed.statuses).toHaveLength(3);
    expect(parsed.statuses[0]).toMatchObject({
      messageId: "wamid.OUT1",
      status: "delivered",
      recipient: "+15125550100",
    });
    expect(parsed.statuses[2]).toMatchObject({
      messageId: "wamid.OUT3",
      status: "failed",
      error: "131047: Message undeliverable",
    });
  });

  it("ignores other objects, other fields and malformed input", () => {
    expect(parseMetaWebhook(null)).toEqual({ messages: [], statuses: [] });
    expect(parseMetaWebhook({ object: "page", entry: [] })).toEqual({ messages: [], statuses: [] });
    expect(
      parseMetaWebhook({
        object: "whatsapp_business_account",
        entry: [{ changes: [{ field: "account_update", value: { messages: [{}] } }] }],
      }),
    ).toEqual({ messages: [], statuses: [] });
  });
});

describe("Meta reply status progression", () => {
  it("only moves forward", () => {
    expect(nextReplyStatus(null, "sent")).toBe("sent");
    expect(nextReplyStatus("sent", "delivered")).toBe("delivered");
    expect(nextReplyStatus("delivered", "read")).toBe("read");
    expect(nextReplyStatus("sent", "read")).toBe("read");
    expect(nextReplyStatus("delivered", "delivered")).toBeNull();
    expect(nextReplyStatus("read", "delivered")).toBeNull();
    expect(nextReplyStatus("read", "failed")).toBeNull();
    expect(nextReplyStatus("sent", "failed")).toBe("failed");
    expect(nextReplyStatus("failed", "delivered")).toBeNull();
  });
});

describe("Meta media URL allowlist", () => {
  it("accepts only https Meta-hosted URLs", () => {
    expect(isMetaMediaUrl("https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=1")).toBe(true);
    expect(isMetaMediaUrl("https://scontent.xx.fbcdn.net/x")).toBe(false);
    expect(isMetaMediaUrl("https://evil.example/lookaside.fbsbx.com")).toBe(false);
    expect(isMetaMediaUrl("https://lookaside.fbsbx.com.evil.example/x")).toBe(false);
    expect(isMetaMediaUrl("http://lookaside.fbsbx.com/x")).toBe(false);
    expect(isMetaMediaUrl("not a url")).toBe(false);
  });
});

describe("WhatsApp provider selection", () => {
  it("keeps Twilio when it is configured and no provider is forced", () => {
    expect(
      selectWhatsAppProvider({ explicit: undefined, twilioConfigured: true, metaConfigured: true }),
    ).toBe("twilio");
    expect(
      selectWhatsAppProvider({ explicit: "", twilioConfigured: false, metaConfigured: true }),
    ).toBe("meta");
  });

  it("honours an explicit provider and fails closed when it is not configured", () => {
    expect(
      selectWhatsAppProvider({ explicit: "meta", twilioConfigured: true, metaConfigured: true }),
    ).toBe("meta");
    expect(
      selectWhatsAppProvider({ explicit: "twilio", twilioConfigured: true, metaConfigured: true }),
    ).toBe("twilio");
    expect(
      selectWhatsAppProvider({ explicit: "meta", twilioConfigured: true, metaConfigured: false }),
    ).toBeNull();
    expect(
      selectWhatsAppProvider({ explicit: "twilio", twilioConfigured: false, metaConfigured: true }),
    ).toBeNull();
    expect(
      selectWhatsAppProvider({ explicit: "other", twilioConfigured: false, metaConfigured: false }),
    ).toBeNull();
  });
});
