/**
 * Receipt-draft rules for the WhatsApp flow (brief 4.6.2). Pure functions:
 * draft access (ownership, expiry), field corrections, save readiness and
 * reply text. No I/O.
 */
import { isValidIsoDate } from "@/lib/compliance/dates";
import {
  EXPENSE_CATEGORY_VALUES,
  categoryLabel,
  type ExpenseCategoryValue,
} from "@/lib/expenses/categories";
import { formatDate, formatMoney } from "@/lib/format";
import { centsToDecimalString, parseMoneyToCents } from "@/lib/invoices/money";
import type { CorrectField } from "./commands";

export const RECEIPT_DRAFT_TTL_MS = 24 * 60 * 60 * 1000;

export interface ReceiptDraftState {
  id: string;
  businessId: string;
  ref: string;
  status: "open" | "saved" | "cancelled" | "expired";
  date: string | null;
  vendor: string | null;
  amount: string | null;
  currency: string;
  category: string;
  needsClarification: boolean;
  duplicateExpenseId: string | null;
  duplicateKind: "file" | "similar" | null;
  expiresAt: string;
}

export type DraftAccess = "ok" | "not_found" | "expired" | "closed";

/**
 * A draft can only be used by the business that owns it and only while it is
 * open and unexpired. A draft from another business is reported as not found
 * so cross-business attempts reveal nothing.
 */
export function checkDraftAccess(
  draft: ReceiptDraftState | null,
  businessId: string,
  nowIso: string,
): DraftAccess {
  if (!draft) return "not_found";
  if (draft.businessId !== businessId) return "not_found";
  if (draft.status !== "open") return "closed";
  if (draft.expiresAt <= nowIso) return "expired";
  return "ok";
}

export function accessFailureReply(access: Exclude<DraftAccess, "ok">, ref: string): string {
  if (access === "expired") {
    return `${ref} has expired. Send the receipt photo again to start a new draft.`;
  }
  if (access === "closed") {
    return `${ref} is already saved, cancelled or replaced.`;
  }
  return `I couldn't find draft ${ref} for this business.`;
}

export type CorrectionResult =
  | { ok: true; patch: Partial<ReceiptDraftState> }
  | { ok: false; error: string };

/** Validate and apply CORRECT R-### <field> <value>. */
export function applyCorrection(field: CorrectField, rawValue: string): CorrectionResult {
  const value = rawValue.trim();
  if (field === "date") {
    if (!isValidIsoDate(value)) {
      return { ok: false, error: "Use a date like 2026-12-01 (YYYY-MM-DD)." };
    }
    return { ok: true, patch: { date: value } };
  }
  if (field === "vendor") {
    if (!value) return { ok: false, error: "Vendor can't be empty." };
    if (value.length > 120) return { ok: false, error: "Keep the vendor name under 120 characters." };
    return { ok: true, patch: { vendor: value } };
  }
  if (field === "amount") {
    let cents: number;
    try {
      cents = parseMoneyToCents(value);
    } catch {
      return { ok: false, error: "Enter an amount like 42.80." };
    }
    if (cents <= 0) return { ok: false, error: "The amount must be greater than zero." };
    // The owner typed a USD amount; that resolves an unreadable/unsupported currency.
    return {
      ok: true,
      patch: { amount: centsToDecimalString(cents), currency: "USD", needsClarification: false },
    };
  }
  if (field === "category") {
    const key = value.toLowerCase().replace(/[\s-]+/g, "_");
    if (!(EXPENSE_CATEGORY_VALUES as readonly string[]).includes(key)) {
      return {
        ok: false,
        error: `Choose one of: ${EXPENSE_CATEGORY_VALUES.join(", ")}.`,
      };
    }
    return { ok: true, patch: { category: key } };
  }
  return { ok: false, error: "Unknown field." };
}

export function missingFields(draft: Pick<ReceiptDraftState, "date" | "vendor" | "amount">): string[] {
  const missing: string[] = [];
  if (!draft.date) missing.push("date");
  if (!draft.vendor) missing.push("vendor");
  if (!draft.amount) missing.push("amount");
  return missing;
}

export type SaveCheck =
  | { ok: true; linkedExpenseId: string | null }
  | { ok: false; reply: string };

/**
 * Decide whether SAVE R-### can save an expense. Never treats an unreadable
 * amount or a non-USD currency as a valid USD expense. Duplicates need an
 * explicit LINK or KEEP choice.
 */
export function checkSave(
  draft: ReceiptDraftState,
  choice: "link" | "keep" | null,
  nowIso: string,
): SaveCheck {
  const access = checkDraftAccess(draft, draft.businessId, nowIso);
  if (access !== "ok") return { ok: false, reply: accessFailureReply(access, draft.ref) };

  const missing = missingFields(draft);
  const currencyProblem = draft.currency !== "USD";
  if (missing.length > 0 || currencyProblem || draft.needsClarification) {
    const lines = [`I can't save ${draft.ref} yet.`];
    if (missing.includes("amount") || currencyProblem) {
      lines.push(
        currencyProblem && draft.amount
          ? `The currency on this receipt is ${draft.currency}, which Teddy K Books doesn't record (USD only). If the total really is in US dollars, reply: CORRECT ${draft.ref} amount <amount>`
          : `The total is unreadable. Reply: CORRECT ${draft.ref} amount <amount>`,
      );
    }
    if (missing.includes("date")) lines.push(`The date is unreadable. Reply: CORRECT ${draft.ref} date YYYY-MM-DD`);
    if (missing.includes("vendor")) lines.push(`The vendor is unreadable. Reply: CORRECT ${draft.ref} vendor <name>`);
    return { ok: false, reply: lines.join("\n") };
  }

  if (draft.duplicateExpenseId) {
    if (choice === null) {
      const why =
        draft.duplicateKind === "file"
          ? "This looks like a receipt you already saved."
          : "An expense with a similar vendor, same amount and a date within 3 days already exists.";
      return {
        ok: false,
        reply: [
          `${draft.ref}: possible duplicate. ${why}`,
          `Reply SAVE ${draft.ref} LINK if it's the same expense (it won't be counted twice), or SAVE ${draft.ref} KEEP if it's different.`,
        ].join("\n"),
      };
    }
    return { ok: true, linkedExpenseId: choice === "link" ? draft.duplicateExpenseId : null };
  }

  return { ok: true, linkedExpenseId: null };
}

export function formatReceiptSummary(draft: ReceiptDraftState): string {
  const lines = [`Receipt draft ${draft.ref} — not saved yet`];
  lines.push(`Date: ${draft.date ? formatDate(draft.date) : "unreadable"}`);
  lines.push(`Vendor: ${draft.vendor ?? "unreadable"}`);
  lines.push(
    `Amount: ${
      draft.amount
        ? `${draft.currency === "USD" ? "USD " : `${draft.currency} `}${formatMoney(draft.amount)}`
        : "unreadable"
    }`,
  );
  lines.push(`Category: ${categoryLabel(draft.category)}`);
  if (draft.duplicateExpenseId) {
    lines.push(
      draft.duplicateKind === "file"
        ? "⚠ You already saved this exact receipt."
        : "⚠ A similar expense already exists (same amount, within 3 days).",
    );
  }
  const missing = missingFields(draft);
  if (missing.length > 0 || draft.currency !== "USD" || draft.needsClarification) {
    lines.push("⚠ Some fields need clarification before saving.");
  }
  lines.push(
    `Reply SAVE ${draft.ref} to save, or CANCEL ${draft.ref} to discard.`,
    `Fix a field: CORRECT ${draft.ref} date YYYY-MM-DD | vendor <name> | amount 42.80 | category <value>.`,
  );
  return lines.join("\n");
}

export function isImageType(contentType: string): boolean {
  return ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(
    contentType.toLowerCase().split(";")[0].trim(),
  );
}

export function categoryValue(value: string): ExpenseCategoryValue {
  return value as ExpenseCategoryValue;
}
