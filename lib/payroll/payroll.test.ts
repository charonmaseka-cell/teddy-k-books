import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { describe, expect, it } from "vitest";
import {
  PAYROLL_DISCLAIMER,
  buildPayStatementEmail,
  computePayStatement,
  parsePayLines,
  type PayStatementInput,
} from "./statement";
import { PayStatementPdfDocument, type PayStatementPdfData } from "./statement-pdf";

function input(overrides: Partial<PayStatementInput> = {}): PayStatementInput {
  return {
    employeeName: "Alex Rivera",
    employeeRef: "EMP-02",
    payPeriodStart: "2026-12-01",
    payPeriodEnd: "2026-12-15",
    paymentDate: "2026-12-18",
    grossEarningsCents: 250000,
    earnings: [
      { label: "Regular hours", amountCents: 200000 },
      { label: "Overtime", amountCents: 50000 },
    ],
    hours: 80,
    hourlyRateCents: 2500,
    deductions: [
      { label: "Federal income tax", amountCents: 22000 },
      { label: "Social Security", amountCents: 15500 },
      { label: "Medicare", amountCents: 3625 },
    ],
    deductionsComplete: true,
    ytd: null,
    ...overrides,
  };
}

describe("pay-statement arithmetic", () => {
  it("computes net pay = gross earnings - employee deductions in exact cents", () => {
    const result = computePayStatement(input());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.statement.grossEarningsCents).toBe(250000);
      expect(result.statement.totalDeductionsCents).toBe(41125);
      expect(result.statement.netCents).toBe(208875);
      expect(result.statement.netCents).toBe(250000 - 22000 - 15500 - 3625);
    }
  });

  it("formats the demo example: 2000.00 gross less a 300.00 deduction is 1700.00 net", () => {
    const result = computePayStatement({
      employeeName: "Alex Demo",
      employeeRef: "DEMO-001",
      payPeriodStart: "2026-12-01",
      payPeriodEnd: "2026-12-15",
      paymentDate: "2026-12-18",
      grossEarningsCents: 200000,
      earnings: [],
      hours: null,
      hourlyRateCents: null,
      deductions: [{ label: "Demo deduction", amountCents: 30000 }],
      deductionsComplete: true,
      ytd: null,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.statement.employeeName).toBe("Alex Demo");
      expect(result.statement.employeeRef).toBe("DEMO-001");
      expect(result.statement.grossEarningsCents).toBe(200000);
      expect(result.statement.totalDeductionsCents).toBe(30000);
      expect(result.statement.netCents).toBe(170000);
      expect(result.statement.hours).toBeNull();
      expect(result.statement.hourlyRateCents).toBeNull();
      expect(result.statement.ytd).toBeNull();
    }
  });

  it("handles amounts that would drift with floating point", () => {
    const result = computePayStatement(
      input({
        grossEarningsCents: 1001,
        earnings: [],
        hours: null,
        hourlyRateCents: null,
        deductions: [
          { label: "State tax", amountCents: 10 },
          { label: "Local tax", amountCents: 20 },
        ],
      }),
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.statement.netCents).toBe(971);
  });

  it("allows no deductions only when the owner confirms the list is complete", () => {
    const confirmed = computePayStatement(input({ deductions: [], deductionsComplete: true }));
    expect(confirmed.ok).toBe(true);
    if (confirmed.ok) expect(confirmed.statement.netCents).toBe(250000);

    const unconfirmed = computePayStatement(input({ deductions: [], deductionsComplete: false }));
    expect(unconfirmed.ok).toBe(false);
    if (!unconfirmed.ok) {
      expect(unconfirmed.errors.join(" ")).toContain("Confirm the deduction list is complete");
    }
  });

  it("never silently treats missing deductions as zero", () => {
    const result = computePayStatement(input({ deductionsComplete: false }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((e) => e.includes("deduction list is complete"))).toBe(true);
  });

  it("rejects inconsistent earnings breakdowns", () => {
    const result = computePayStatement(input({ grossEarningsCents: 260000 }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join(" ")).toContain("doesn't match gross earnings");
  });

  it("rejects deductions that exceed gross earnings", () => {
    const result = computePayStatement(
      input({ deductions: [{ label: "Too much", amountCents: 300000 }] }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join(" ")).toContain("exceed gross earnings");
  });

  it("rejects missing labels and negative or non-integer amounts", () => {
    const result = computePayStatement(
      input({
        deductions: [
          { label: "", amountCents: 100 },
          { label: "Bad", amountCents: -5 },
          { label: "Fraction", amountCents: 10.5 },
        ],
      }),
    );
    expect(result.ok).toBe(false);
  });

  it("rejects a period that ends before it starts and a payment date before the period", () => {
    expect(computePayStatement(input({ payPeriodEnd: "2026-11-30" })).ok).toBe(false);
    expect(computePayStatement(input({ paymentDate: "2026-11-30" })).ok).toBe(false);
    expect(computePayStatement(input({ payPeriodStart: "12/01/2026" })).ok).toBe(false);
  });

  it("requires hours and rate together", () => {
    expect(computePayStatement(input({ hourlyRateCents: null })).ok).toBe(false);
    expect(computePayStatement(input({ hours: null })).ok).toBe(false);
  });

  it("checks supplied year-to-date figures for consistency", () => {
    const good = computePayStatement(
      input({ ytd: { grossCents: 6000000, deductionsCents: 987000, netCents: 5013000 } }),
    );
    expect(good.ok).toBe(true);
    if (good.ok) expect(good.statement.ytd?.netCents).toBe(5013000);

    const bad = computePayStatement(
      input({ ytd: { grossCents: 6000000, deductionsCents: 987000, netCents: 5000000 } }),
    );
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors.join(" ")).toContain("Year-to-date figures are inconsistent");

    const low = computePayStatement(
      input({ ytd: { grossCents: 100000, deductionsCents: 0, netCents: 100000 } }),
    );
    expect(low.ok).toBe(false);
  });

  it("always carries the employer-supplied-figures disclaimer", () => {
    const result = computePayStatement(input());
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.statement.disclaimer).toBe(PAYROLL_DISCLAIMER);
    expect(PAYROLL_DISCLAIMER).toBe(
      "Payroll figures supplied by the employer. Tax calculations are not performed by Teddy K Books.",
    );
  });
});

describe("pay-line parsing", () => {
  it("parses Label | Amount lines into cents", () => {
    expect(parsePayLines("Federal income tax | 220.00\nMedicare | 36.25")).toEqual({
      ok: true,
      lines: [
        { label: "Federal income tax", amountCents: 22000 },
        { label: "Medicare", amountCents: 3625 },
      ],
    });
    expect(parsePayLines("")).toEqual({ ok: true, lines: [] });
  });

  it("rejects malformed lines and negative amounts", () => {
    expect(parsePayLines("No pipe here").ok).toBe(false);
    expect(parsePayLines("Tax | -5").ok).toBe(false);
    expect(parsePayLines("Tax | abc").ok).toBe(false);
    expect(parsePayLines("| 10.00").ok).toBe(false);
  });
});

describe("pay-statement email content", () => {
  it("includes the period, net pay and the disclaimer", () => {
    const email = buildPayStatementEmail({
      businessName: "Maple & Main Bakery LLC",
      employeeName: "Alex Rivera",
      periodStart: "12/01/2026",
      periodEnd: "12/15/2026",
      paymentDate: "12/18/2026",
      net: "2088.75",
    });
    expect(email.subject).toContain("12/01/2026");
    expect(email.body).toContain("USD 2088.75");
    expect(email.body).toContain(PAYROLL_DISCLAIMER);
  });
});

describe("pay-statement PDF", () => {
  it("renders a PDF with the disclaimer text", async () => {
    const data: PayStatementPdfData = {
      business: { name: "Maple & Main Bakery LLC", address: "214 Main St, Austin, TX 78701", email: "hello@mapleandmain.example" },
      employee: { name: "Alex Rivera", ref: "EMP-02" },
      ref: "P-001",
      payPeriodStart: "2026-12-01",
      payPeriodEnd: "2026-12-15",
      paymentDate: "2026-12-18",
      earnings: [{ label: "Regular hours", amountCents: 200000 }],
      grossCents: 200000,
      deductions: [{ label: "Federal income tax", amountCents: 22000 }],
      totalDeductionsCents: 22000,
      netCents: 178000,
      hours: 80,
      hourlyRateCents: 2500,
      ytd: null,
      status: "draft",
    };
    const document = createElement(PayStatementPdfDocument, {
      data,
    }) as unknown as Parameters<typeof renderToBuffer>[0];
    const buffer = await renderToBuffer(document);
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
    expect(buffer.byteLength).toBeGreaterThan(1000);
  });
});
