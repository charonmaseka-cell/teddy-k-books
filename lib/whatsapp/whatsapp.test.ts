import { describe, expect, it } from "vitest";
import { getExpectedTwilioSignature } from "twilio/lib/webhooks/webhooks";
import {
  UNKNOWN_SENDER_REPLY,
  normalizePhoneE164,
  normalizeRef,
  parseCommand,
} from "./commands";
import {
  RECEIPT_DRAFT_TTL_MS,
  accessFailureReply,
  applyCorrection,
  checkDraftAccess,
  checkSave,
  formatReceiptSummary,
  type ReceiptDraftState,
} from "./policy";
import { isValidTwilioSignature } from "./signature";

const NOW = "2026-12-18T12:00:00.000Z";

function draft(overrides: Partial<ReceiptDraftState> = {}): ReceiptDraftState {
  return {
    id: "d1",
    businessId: "biz-a",
    ref: "R-014",
    status: "open",
    date: "2026-12-01",
    vendor: "Hill Country Mill",
    amount: "42.80",
    currency: "USD",
    category: "supplies",
    needsClarification: false,
    duplicateExpenseId: null,
    duplicateKind: null,
    expiresAt: new Date(Date.parse(NOW) + RECEIPT_DRAFT_TTL_MS).toISOString(),
    ...overrides,
  };
}

describe("command parsing", () => {
  it("parses LINK codes and phone numbers", () => {
    expect(parseCommand("LINK 482913")).toEqual({ kind: "link", code: "482913" });
    expect(normalizePhoneE164("whatsapp:+1 (512) 555-0100")).toBe("+15125550100");
    expect(normalizePhoneE164("5125550100")).toBe("+5125550100");
    expect(normalizePhoneE164("abc")).toBeNull();
    expect(normalizeRef("r-14", "R")).toBe("R-014");
    expect(normalizeRef("I-014", "R")).toBeNull();
  });

  it("parses SAVE with and without a duplicate choice", () => {
    expect(parseCommand("SAVE R-014")).toEqual({ kind: "save", ref: "R-014", choice: null });
    expect(parseCommand("save r-14 link")).toEqual({ kind: "save", ref: "R-014", choice: "link" });
    expect(parseCommand("SAVE R-014 KEEP")).toEqual({ kind: "save", ref: "R-014", choice: "keep" });
  });

  it("parses CANCEL, CORRECT and SEND", () => {
    expect(parseCommand("CANCEL R-014")).toEqual({ kind: "cancel", ref: "R-014" });
    expect(parseCommand("CORRECT R-014 vendor Capitol Paper Co")).toEqual({
      kind: "correct",
      ref: "R-014",
      field: "vendor",
      value: "Capitol Paper Co",
    });
    expect(parseCommand("SEND I-014")).toEqual({ kind: "send", ref: "I-014" });
    expect(parseCommand("send P-3")).toEqual({ kind: "send", ref: "P-003" });
  });

  it("parses the invoice email command", () => {
    expect(parseCommand("Email invoice INV-0001 to Riverbend Cafe.")).toEqual({
      kind: "email_invoice",
      invoiceNumber: "INV-0001",
      customerName: "Riverbend Cafe",
    });
  });

  it("parses the pay statement request", () => {
    expect(
      parseCommand("Prepare Alex's December pay statement from the saved payroll figures."),
    ).toEqual({ kind: "prepare_pay", employeeName: "Alex", month: "december" });
    expect(parseCommand("PREPARE PAY Alex Dec")).toEqual({
      kind: "prepare_pay",
      employeeName: "Alex",
      month: "december",
    });
  });

  it("does not guess at unknown text", () => {
    expect(parseCommand("SAVE everything")).toEqual({ kind: "unknown", text: "SAVE everything" });
    expect(parseCommand("")).toEqual({ kind: "help" });
  });
});

describe("draft access and business scoping", () => {
  it("rejects a draft that belongs to another business", () => {
    expect(checkDraftAccess(draft({ businessId: "biz-b" }), "biz-a", NOW)).toBe("not_found");
    expect(checkDraftAccess(null, "biz-a", NOW)).toBe("not_found");
  });

  it("rejects expired and closed drafts", () => {
    const expired = draft({ expiresAt: "2026-12-18T11:59:59.000Z" });
    expect(checkDraftAccess(expired, "biz-a", NOW)).toBe("expired");
    expect(accessFailureReply("expired", "R-014")).toContain("expired");
    expect(checkDraftAccess(draft({ status: "cancelled" }), "biz-a", NOW)).toBe("closed");
    expect(checkDraftAccess(draft({ status: "saved" }), "biz-a", NOW)).toBe("closed");
    expect(checkDraftAccess(draft(), "biz-a", NOW)).toBe("ok");
  });
});

describe("receipt corrections", () => {
  it("validates each field", () => {
    expect(applyCorrection("date", "2026-12-01")).toEqual({ ok: true, patch: { date: "2026-12-01" } });
    expect(applyCorrection("date", "12/01/2026").ok).toBe(false);
    expect(applyCorrection("vendor", "Capitol Paper")).toEqual({
      ok: true,
      patch: { vendor: "Capitol Paper" },
    });
    expect(applyCorrection("amount", "42.8")).toEqual({
      ok: true,
      patch: { amount: "42.80", currency: "USD", needsClarification: false },
    });
    expect(applyCorrection("amount", "abc").ok).toBe(false);
    expect(applyCorrection("amount", "0").ok).toBe(false);
    expect(applyCorrection("category", "office")).toEqual({ ok: true, patch: { category: "office" } });
    expect(applyCorrection("category", "office_supplies").ok).toBe(false);
  });
});

describe("receipt save, cancel and duplicates", () => {
  it("saves a complete USD draft with no duplicate", () => {
    expect(checkSave(draft(), null, NOW)).toEqual({ ok: true, linkedExpenseId: null });
  });

  it("refuses an unreadable amount and asks for clarification", () => {
    const result = checkSave(draft({ amount: null, needsClarification: true }), null, NOW);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reply).toContain("CORRECT R-014 amount");
  });

  it("never treats an unsupported currency as a valid USD expense", () => {
    const result = checkSave(draft({ currency: "EUR", needsClarification: true }), null, NOW);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reply).toContain("EUR");
  });

  it("requires LINK or KEEP for a duplicate", () => {
    const dup = draft({ duplicateExpenseId: "exp-1", duplicateKind: "similar" });
    const noChoice = checkSave(dup, null, NOW);
    expect(noChoice.ok).toBe(false);
    if (!noChoice.ok) expect(noChoice.reply).toContain("SAVE R-014 LINK");
    expect(checkSave(dup, "link", NOW)).toEqual({ ok: true, linkedExpenseId: "exp-1" });
    expect(checkSave(dup, "keep", NOW)).toEqual({ ok: true, linkedExpenseId: null });
  });

  it("refuses expired or cancelled drafts", () => {
    expect(checkSave(draft({ expiresAt: "2026-12-17T00:00:00.000Z" }), null, NOW).ok).toBe(false);
    expect(checkSave(draft({ status: "cancelled" }), null, NOW).ok).toBe(false);
  });

  it("formats the draft summary with the ref and commands", () => {
    const text = formatReceiptSummary(draft());
    expect(text).toContain("R-014");
    expect(text).toContain("Hill Country Mill");
    expect(text).toContain("12/01/2026");
    expect(text).toContain("$42.80");
    expect(text).toContain("SAVE R-014");
    expect(text).toContain("CANCEL R-014");
  });
});

describe("Twilio webhook signatures", () => {
  const authToken = "test-auth-token";
  const url = "https://example.ngrok-free.app/api/webhooks/twilio/whatsapp";
  const params = { MessageSid: "SM123", From: "whatsapp:+15125550100", Body: "HELP" };
  const goodSignature = getExpectedTwilioSignature(authToken, url, params);

  it("accepts a valid signature for the exact URL and params", () => {
    expect(isValidTwilioSignature({ authToken, signature: goodSignature, url, params })).toBe(true);
  });

  it("rejects invalid, missing or tampered signatures", () => {
    expect(isValidTwilioSignature({ authToken, signature: "bad", url, params })).toBe(false);
    expect(isValidTwilioSignature({ authToken, signature: null, url, params })).toBe(false);
    expect(isValidTwilioSignature({ authToken, signature: "", url, params })).toBe(false);
    expect(
      isValidTwilioSignature({
        authToken,
        signature: goodSignature,
        url,
        params: { ...params, Body: "SAVE R-014" },
      }),
    ).toBe(false);
  });

  it("rejects a signature made for a different URL or token", () => {
    const otherUrl = "https://other.ngrok-free.app/api/webhooks/twilio/whatsapp";
    expect(isValidTwilioSignature({ authToken, signature: goodSignature, url: otherUrl, params })).toBe(false);
    expect(
      isValidTwilioSignature({ authToken: "other-token", signature: goodSignature, url, params }),
    ).toBe(false);
  });

  it("fails closed when the webhook URL or token is not configured", () => {
    expect(isValidTwilioSignature({ authToken: undefined, signature: goodSignature, url, params })).toBe(false);
    expect(isValidTwilioSignature({ authToken, signature: goodSignature, url: undefined, params })).toBe(false);
  });
});

describe("unknown sender", () => {
  it("gives setup instructions without any business information", () => {
    expect(UNKNOWN_SENDER_REPLY).toContain("Settings");
    expect(UNKNOWN_SENDER_REPLY).toContain("LINK <code>");
    expect(UNKNOWN_SENDER_REPLY.toLowerCase()).not.toContain("maple");
  });
});
