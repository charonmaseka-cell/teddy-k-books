/**
 * Plain-text WhatsApp commands (brief 4.6). Pure parsing and formatting —
 * no I/O. Message text is untrusted input: everything here is strict and
 * returns null / "unknown" rather than guessing.
 */

export type DraftPrefix = "R" | "I" | "P";

export type WhatsAppCommand =
  | { kind: "link"; code: string }
  | { kind: "save"; ref: string; choice: "link" | "keep" | null }
  | { kind: "cancel"; ref: string }
  | { kind: "correct"; ref: string; field: CorrectField; value: string }
  | { kind: "send"; ref: string }
  | { kind: "email_invoice"; invoiceNumber: string; customerName: string }
  | { kind: "prepare_pay"; employeeName: string; month: string }
  | { kind: "help" }
  | { kind: "unknown"; text: string };

export type CorrectField = "date" | "vendor" | "amount" | "category";

/** R-14 / r-014 → R-014. Returns null for anything malformed. */
export function normalizeRef(input: string, expectedPrefix?: DraftPrefix): string | null {
  const match = /^([RIP])-(\d{1,4})$/i.exec(input.trim());
  if (!match) return null;
  const prefix = match[1].toUpperCase() as DraftPrefix;
  if (expectedPrefix && prefix !== expectedPrefix) return null;
  const number = Number(match[2]);
  if (!Number.isInteger(number) || number < 1) return null;
  return formatRef(prefix, number);
}

export function formatRef(prefix: DraftPrefix, number: number): string {
  return `${prefix}-${String(number).padStart(3, "0")}`;
}

export function refNumber(ref: string): number | null {
  const match = /^[RIP]-(\d{1,4})$/.exec(ref);
  return match ? Number(match[1]) : null;
}

/** "+1 (512) 555-0100", "whatsapp:+15125550100" → "+15125550100"; null if invalid. */
export function normalizePhoneE164(input: string): string | null {
  let value = input.trim().replace(/^whatsapp:/i, "").replace(/[\s().-]/g, "");
  if (!value.startsWith("+")) {
    if (/^\d{10,15}$/.test(value)) value = `+${value}`;
    else return null;
  }
  return /^\+[1-9]\d{7,14}$/.test(value) ? value : null;
}

const MONTHS = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];

/** "December" / "Dec" → "december"; null if not a month name. */
export function normalizeMonthName(input: string): string | null {
  const value = input.trim().toLowerCase();
  if (!/^[a-z]+$/.test(value)) return null;
  const full = MONTHS.find((m) => m === value);
  if (full) return full;
  if (value.length >= 3) {
    const matches = MONTHS.filter((m) => m.startsWith(value));
    if (matches.length === 1) return matches[0];
  }
  return null;
}

export function parseCommand(rawText: string): WhatsAppCommand {
  const text = rawText.replace(/\s+/g, " ").trim();
  if (!text) return { kind: "help" };

  let m = /^LINK\s+(\d{6})$/i.exec(text);
  if (m) return { kind: "link", code: m[1] };

  m = /^SAVE\s+([Rr]-\d{1,4})(?:\s+(LINK|KEEP))?$/i.exec(text);
  if (m) {
    const ref = normalizeRef(m[1], "R");
    if (ref) {
      return {
        kind: "save",
        ref,
        choice: m[2] ? (m[2].toLowerCase() as "link" | "keep") : null,
      };
    }
  }

  m = /^CANCEL\s+([RIP]-\d{1,4})$/i.exec(text);
  if (m) {
    const ref = normalizeRef(m[1]);
    if (ref) return { kind: "cancel", ref };
  }

  m = /^CORRECT\s+([Rr]-\d{1,4})\s+(date|vendor|amount|category)\s+(.+)$/i.exec(text);
  if (m) {
    const ref = normalizeRef(m[1], "R");
    if (ref) {
      return {
        kind: "correct",
        ref,
        field: m[2].toLowerCase() as CorrectField,
        value: m[3].trim(),
      };
    }
  }

  m = /^SEND\s+([IP]-\d{1,4})$/i.exec(text);
  if (m) {
    const ref = normalizeRef(m[1]);
    if (ref) return { kind: "send", ref };
  }

  m = /^EMAIL\s+INVOICE\s+(INV-\d{1,6})\s+TO\s+(.+?)[.!]?$/i.exec(text);
  if (m) {
    return {
      kind: "email_invoice",
      invoiceNumber: m[1].toUpperCase(),
      customerName: m[2].trim(),
    };
  }

  // "Prepare Alex's December pay statement from the saved payroll figures."
  m = /^PREPARE\s+(.+?)'s\s+([A-Za-z]+)\s+pay\s+statement(?:\s+.*)?[.!]?$/i.exec(text);
  if (m) {
    const month = normalizeMonthName(m[2]);
    if (month && m[1].trim()) {
      return { kind: "prepare_pay", employeeName: m[1].trim(), month };
    }
  }
  // Fallback without apostrophe: "PREPARE PAY Alex December"
  m = /^PREPARE\s+PAY\s+(.+?)\s+([A-Za-z]+)[.!]?$/i.exec(text);
  if (m) {
    const month = normalizeMonthName(m[2]);
    if (month && m[1].trim()) {
      return { kind: "prepare_pay", employeeName: m[1].trim(), month };
    }
  }

  if (/^(help|hi|hello|menu|start|\?)$/i.test(text)) return { kind: "help" };
  return { kind: "unknown", text };
}

export const UNKNOWN_SENDER_REPLY = [
  "This WhatsApp number isn't linked to a Teddy K Books account.",
  "To link it: sign in to Teddy K Books, open Settings → WhatsApp, enter this number, then send LINK <code> from this number within 10 minutes.",
].join("\n");

export const HELP_REPLY = [
  "Teddy K Books commands:",
  "• Send a receipt photo to get a draft (R-001).",
  "• CORRECT R-001 vendor|date|amount|category <value>",
  "• SAVE R-001  or  CANCEL R-001",
  "• Email invoice INV-0001 to <customer name>.",
  "• SEND I-001  or  CANCEL I-001",
  "• Prepare <name>'s <month> pay statement from the saved payroll figures.",
  "• SEND P-001  or  CANCEL P-001",
].join("\n");
