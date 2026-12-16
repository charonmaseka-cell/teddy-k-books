import { describe, expect, it } from "vitest";
import {
  balanceDueCents,
  centsToDecimalString,
  computeInvoiceTotals,
  lineTotalCents,
  MoneyInputError,
  parseMoneyToCents,
  parseQuantityToMillis,
} from "./money";
import { formatInvoiceNumber, nextInvoiceNumber } from "./numbering";
import { invoiceStatus } from "./status";

describe("parseMoneyToCents", () => {
  it("parses dollars to integer cents", () => {
    expect(parseMoneyToCents("1200")).toBe(120000);
    expect(parseMoneyToCents("42.80")).toBe(4280);
    expect(parseMoneyToCents("$1,234.50")).toBe(123450);
    expect(parseMoneyToCents("0.01")).toBe(1);
    expect(parseMoneyToCents(850)).toBe(85000);
  });

  it("rejects invalid amounts", () => {
    expect(() => parseMoneyToCents("")).toThrow(MoneyInputError);
    expect(() => parseMoneyToCents("abc")).toThrow(MoneyInputError);
    expect(() => parseMoneyToCents("1.234")).toThrow(MoneyInputError);
    expect(() => parseMoneyToCents("-5")).toThrow(MoneyInputError);
  });
});

describe("parseQuantityToMillis", () => {
  it("parses up to three decimals", () => {
    expect(parseQuantityToMillis("2")).toBe(2000);
    expect(parseQuantityToMillis("2.5")).toBe(2500);
    expect(parseQuantityToMillis("0.125")).toBe(125);
  });

  it("rejects invalid quantities", () => {
    expect(() => parseQuantityToMillis("two")).toThrow(MoneyInputError);
    expect(() => parseQuantityToMillis("1.2345")).toThrow(MoneyInputError);
  });
});

describe("line totals and rounding", () => {
  it("multiplies quantity by unit price exactly", () => {
    expect(lineTotalCents("2", "1200.00")).toBe(240000);
    expect(lineTotalCents("1", "850")).toBe(85000);
    expect(lineTotalCents("4", "3.00")).toBe(1200);
  });

  it("rounds half-up to the nearest cent", () => {
    // 0.5 × $0.01 = $0.005 → $0.01
    expect(lineTotalCents("0.5", "0.01")).toBe(1);
    // 1.5 × $0.01 = $0.015 → $0.02
    expect(lineTotalCents("1.5", "0.01")).toBe(2);
    // 2.5 × $10.00 = $25.00 (no rounding)
    expect(lineTotalCents("2.5", "10.00")).toBe(2500);
    // 0.125 × $1.00 = $0.125 → $0.13
    expect(lineTotalCents("0.125", "1.00")).toBe(13);
  });

  it("does not accumulate float error over many lines", () => {
    const lines = Array.from({ length: 100 }, (_, i) => ({
      description: `Line ${i}`,
      quantity: "3",
      unitPrice: "0.07",
    }));
    const totals = computeInvoiceTotals(lines);
    // Each line: 3 × $0.07 = $0.21 exactly; 100 lines = $21.00.
    expect(totals.totalCents).toBe(2100);
  });
});

describe("computeInvoiceTotals", () => {
  it("sums line amounts into subtotal and total", () => {
    const totals = computeInvoiceTotals([
      { description: "Bread", quantity: "2", unitPrice: "12.00" },
      { description: "Catering", quantity: "1", unitPrice: "1200.00" },
    ]);
    expect(totals.subtotalCents).toBe(122400);
    expect(totals.totalCents).toBe(122400);
    expect(totals.lines[0].amountCents).toBe(2400);
    expect(totals.lines[1].amountCents).toBe(120000);
  });

  it("rejects empty invoices, blank descriptions and zero quantities", () => {
    expect(() => computeInvoiceTotals([])).toThrow(MoneyInputError);
    expect(() =>
      computeInvoiceTotals([{ description: "  ", quantity: "1", unitPrice: "1.00" }]),
    ).toThrow(MoneyInputError);
    expect(() =>
      computeInvoiceTotals([{ description: "Bread", quantity: "0", unitPrice: "1.00" }]),
    ).toThrow(MoneyInputError);
  });
});

describe("centsToDecimalString", () => {
  it("formats cents as a decimal for numeric columns", () => {
    expect(centsToDecimalString(122400)).toBe("1224.00");
    expect(centsToDecimalString(1)).toBe("0.01");
    expect(centsToDecimalString(0)).toBe("0.00");
    expect(centsToDecimalString(-500)).toBe("-5.00");
  });
});

describe("balanceDueCents", () => {
  it("subtracts payments and never goes below zero", () => {
    expect(balanceDueCents(120000, 50000)).toBe(70000);
    expect(balanceDueCents(120000, 120000)).toBe(0);
    expect(balanceDueCents(120000, 130000)).toBe(0);
  });
});

describe("invoice numbering", () => {
  it("starts at INV-0001", () => {
    expect(nextInvoiceNumber([])).toBe("INV-0001");
  });

  it("increments past the highest number", () => {
    expect(nextInvoiceNumber(["INV-0001", "INV-0002"])).toBe("INV-0003");
    expect(nextInvoiceNumber(["INV-0045"])).toBe("INV-0046");
  });

  it("handles gaps and ignores other formats", () => {
    expect(nextInvoiceNumber(["INV-0001", "INV-0009"])).toBe("INV-0010");
    expect(nextInvoiceNumber(["draft-1", "INV-0007"])).toBe("INV-0008");
  });

  it("pads to four digits and beyond", () => {
    expect(formatInvoiceNumber(1)).toBe("INV-0001");
    expect(formatInvoiceNumber(9999)).toBe("INV-9999");
    expect(formatInvoiceNumber(10000)).toBe("INV-10000");
  });
});

describe("invoice status", () => {
  it("full payment marks an invoice Paid", () => {
    expect(
      invoiceStatus(
        { status: "sent", dueDate: "2027-01-15", totalCents: 10000, paidCents: 10000 },
        "2026-12-16",
      ),
    ).toBe("paid");
  });

  it("partial payment leaves a sent invoice Sent", () => {
    expect(
      invoiceStatus(
        { status: "sent", dueDate: "2027-01-15", totalCents: 10000, paidCents: 5000 },
        "2026-12-16",
      ),
    ).toBe("sent");
  });

  it("a sent invoice past due and unpaid is Overdue", () => {
    expect(
      invoiceStatus(
        { status: "sent", dueDate: "2026-12-01", totalCents: 10000, paidCents: 0 },
        "2026-12-16",
      ),
    ).toBe("overdue");
  });

  it("a partially paid invoice past due is still Overdue with a balance", () => {
    expect(
      invoiceStatus(
        { status: "sent", dueDate: "2026-12-01", totalCents: 10000, paidCents: 4000 },
        "2026-12-16",
      ),
    ).toBe("overdue");
  });

  it("a draft past due is not Overdue", () => {
    expect(
      invoiceStatus(
        { status: "draft", dueDate: "2026-12-01", totalCents: 10000, paidCents: 0 },
        "2026-12-16",
      ),
    ).toBe("draft");
  });

  it("a paid invoice stays Paid even past its due date", () => {
    expect(
      invoiceStatus(
        { status: "sent", dueDate: "2026-12-01", totalCents: 10000, paidCents: 10000 },
        "2026-12-16",
      ),
    ).toBe("paid");
  });
});
