import { describe, expect, it } from "vitest";
import {
  buildInvoiceEmail,
  checkSendApproval,
  classifyResendResult,
  deliveryStatusForEvent,
  type EmailDraftState,
} from "./approval";
import { signSvixPayload, verifySvixSignature } from "./svix";

const NOW = "2026-12-18T12:00:00.000Z";
const SHA = "a".repeat(64);

function draft(overrides: Partial<EmailDraftState> = {}): EmailDraftState {
  return {
    id: "draft-1",
    businessId: "biz-a",
    kind: "invoice",
    relatedId: "inv-1",
    ref: "I-014",
    status: "draft",
    recipientEmail: "billing@riverbend.example",
    subject: "Invoice INV-0001 from Maple & Main Bakery LLC",
    bodyText: "Hi Riverbend Cafe, ...",
    pdfSha256: SHA,
    expiresAt: new Date(Date.parse(NOW) + 24 * 60 * 60 * 1000).toISOString(),
    ...overrides,
  };
}

function check(overrides: Partial<Parameters<typeof checkSendApproval>[0]> = {}) {
  return checkSendApproval({
    draft: draft(),
    businessId: "biz-a",
    currentPdfSha256: SHA,
    currentRecipientEmail: "billing@riverbend.example",
    existingSend: null,
    nowIso: NOW,
    ...overrides,
  });
}

describe("SEND approval", () => {
  it("sends when the draft, PDF hash and recipient all match", () => {
    expect(check()).toEqual({ ok: true });
  });

  it("rejects a draft belonging to another business", () => {
    expect(check({ draft: draft({ businessId: "biz-b" }) })).toMatchObject({ ok: false, code: "not_found" });
    expect(check({ draft: null })).toMatchObject({ ok: false, code: "not_found" });
  });

  it("invalidates approval when the document version changed", () => {
    const result = check({ currentPdfSha256: "b".repeat(64) });
    expect(result).toMatchObject({ ok: false, code: "outdated" });
    if (!result.ok) expect(result.reply).toContain("Nothing was sent");
  });

  it("invalidates approval when the saved recipient changed", () => {
    expect(check({ currentRecipientEmail: "new@riverbend.example" })).toMatchObject({
      ok: false,
      code: "outdated",
    });
  });

  it("rejects expired drafts", () => {
    expect(
      check({ draft: draft({ expiresAt: "2026-12-18T11:59:59.000Z" }) }),
    ).toMatchObject({ ok: false, code: "expired" });
    expect(check({ draft: draft({ status: "expired" }) })).toMatchObject({ ok: false, code: "expired" });
  });

  it("rejects cancelled and superseded drafts", () => {
    expect(check({ draft: draft({ status: "cancelled" }) })).toMatchObject({ ok: false, code: "closed" });
    expect(check({ draft: draft({ status: "superseded" }) })).toMatchObject({ ok: false, code: "closed" });
  });

  it("never sends twice after a successful send", () => {
    for (const status of ["sent", "delivered"] as const) {
      const result = check({ existingSend: { status } });
      expect(result).toMatchObject({ ok: false, code: "already_sent" });
      if (!result.ok) expect(result.reply).toContain("won't be sent again");
    }
  });

  it("does not resend while in flight or after an uncertain result", () => {
    expect(check({ existingSend: { status: "queued" } })).toMatchObject({ ok: false, code: "in_flight" });
    expect(check({ existingSend: { status: "uncertain" } })).toMatchObject({
      ok: false,
      code: "uncertain_before",
    });
  });

  it("does not blindly retry a failed send", () => {
    const result = check({ existingSend: { status: "failed", error: "domain not verified" } });
    expect(result).toMatchObject({ ok: false, code: "failed_before" });
    if (!result.ok) expect(result.reply).toContain("won't be retried automatically");
  });
});

describe("Resend outcome classification", () => {
  it("treats a provider-accepted email as sent, not delivered", () => {
    expect(classifyResendResult({ data: { id: "re_123" }, error: null })).toEqual({
      status: "sent",
      providerMessageId: "re_123",
    });
  });

  it("classifies 4xx errors as failed", () => {
    expect(
      classifyResendResult({
        data: null,
        error: { name: "validation_error", statusCode: 422, message: "bad recipient" },
      }),
    ).toMatchObject({ status: "failed" });
  });

  it("classifies 5xx, thrown errors and unknown outcomes as uncertain", () => {
    expect(
      classifyResendResult({ data: null, error: { name: "application_error", statusCode: 500, message: "boom" } }),
    ).toMatchObject({ status: "uncertain" });
    expect(classifyResendResult({ thrown: true, message: "timeout" })).toMatchObject({
      status: "uncertain",
    });
    expect(classifyResendResult({ data: null, error: { name: "unknown_error" } })).toMatchObject({
      status: "uncertain",
    });
  });
});

describe("delivery webhook events", () => {
  it("maps delivered and failure events", () => {
    expect(deliveryStatusForEvent("email.delivered")).toBe("delivered");
    expect(deliveryStatusForEvent("email.bounced")).toBe("failed");
    expect(deliveryStatusForEvent("email.failed")).toBe("failed");
    expect(deliveryStatusForEvent("email.complained")).toBe("failed");
    expect(deliveryStatusForEvent("email.sent")).toBeNull();
    expect(deliveryStatusForEvent("email.opened")).toBeNull();
  });
});

describe("Svix signature verification (Resend webhooks)", () => {
  const secret = `whsec_${Buffer.from("test-signing-secret-1234567890").toString("base64")}`;
  const id = "msg_1";
  const timestamp = "1797000000";
  const payload = JSON.stringify({ type: "email.delivered", data: { email_id: "re_123" } });
  const signature = signSvixPayload(secret, id, timestamp, payload);

  it("accepts a valid signature within the tolerance", () => {
    expect(
      verifySvixSignature({
        secret,
        id,
        timestamp,
        signatureHeader: signature,
        payload,
        nowSeconds: Number(timestamp) + 10,
      }),
    ).toBe(true);
  });

  it("rejects tampered payloads, wrong secrets, missing headers and stale timestamps", () => {
    const base = { secret, id, timestamp, signatureHeader: signature, payload, nowSeconds: Number(timestamp) };
    expect(verifySvixSignature({ ...base, payload: payload.replace("re_123", "re_999") })).toBe(false);
    expect(verifySvixSignature({ ...base, secret: `whsec_${Buffer.from("other").toString("base64")}` })).toBe(false);
    expect(verifySvixSignature({ ...base, signatureHeader: null })).toBe(false);
    expect(verifySvixSignature({ ...base, secret: undefined })).toBe(false);
    expect(verifySvixSignature({ ...base, nowSeconds: Number(timestamp) + 3600 })).toBe(false);
  });
});

describe("invoice email content", () => {
  it("builds a deterministic subject and body", () => {
    const email = buildInvoiceEmail({
      businessName: "Maple & Main Bakery LLC",
      customerName: "Riverbend Cafe",
      invoiceNumber: "INV-0001",
      total: "200.00",
      dueDate: "12/31/2026",
      paymentInstructions: "Pay by ACH to the account on file.",
    });
    expect(email.subject).toBe("Invoice INV-0001 from Maple & Main Bakery LLC");
    expect(email.body).toContain("Hi Riverbend Cafe,");
    expect(email.body).toContain("USD 200.00");
    expect(email.body).toContain("due 12/31/2026");
    expect(email.body).toContain("Pay by ACH to the account on file.");
  });
});
