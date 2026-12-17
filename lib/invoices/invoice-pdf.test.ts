import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { InvoicePdfDocument } from "./invoice-pdf";
import { buildInvoicePdfData, type InvoicePdfData } from "./pdf-data";

const business = {
  name: "Maple & Main Bakery LLC",
  address: "214 Main St, Austin, TX 78701",
  email: "hello@mapleandmain.example",
  payment_instructions: "Pay by ACH to Maple & Main Bakery LLC, ref your invoice number.",
};

const customer = {
  name: "Riverbend Café",
  email: "orders@riverbend.example",
  address: "12 Example Street, Austin, TX 78702",
};

const invoice = {
  number: "INV-0001",
  issue_date: "2026-12-10",
  due_date: "2027-01-09",
  subtotal: "200.00",
  total: "200.00",
};

const lines = [
  { description: "Weekly bread delivery", quantity: "2", unit_price: "100.00", amount: "200.00", position: 0 },
];

function build(payments: { date: string; amount: string }[] = []): InvoicePdfData {
  return buildInvoicePdfData({ invoice, business, customer, lines, payments });
}

describe("invoice PDF data — sender and bill-to never mix", () => {
  it("puts the business Settings values under From and only the customer's own details under Bill to", () => {
    const data = build();
    expect(data.business).toEqual({
      name: "Maple & Main Bakery LLC",
      address: "214 Main St, Austin, TX 78701",
      email: "hello@mapleandmain.example",
      paymentInstructions: "Pay by ACH to Maple & Main Bakery LLC, ref your invoice number.",
    });
    expect(data.customer).toEqual({
      name: "Riverbend Café",
      email: "orders@riverbend.example",
      address: "12 Example Street, Austin, TX 78702",
    });
    // The customer block must not contain any business contact details.
    expect(data.customer.address).not.toContain("214 Main St");
    expect(data.customer.email).not.toBe(business.email);
    // And the business block must not contain customer details.
    expect(data.business.address).not.toContain("Example Street");
  });

  it("falls back to an empty customer block when the customer row is missing", () => {
    const data = buildInvoicePdfData({ invoice, business, customer: null, lines, payments: [] });
    expect(data.customer).toEqual({ name: "—", email: null, address: null });
  });
});

describe("invoice PDF data — payment instructions", () => {
  it("carries the business payment instructions from Settings", () => {
    expect(build().business.paymentInstructions).toBe(
      "Pay by ACH to Maple & Main Bakery LLC, ref your invoice number.",
    );
  });

  it("is null when Settings has no payment instructions", () => {
    const data = buildInvoicePdfData({
      invoice,
      business: { ...business, payment_instructions: null },
      customer,
      lines,
      payments: [],
    });
    expect(data.business.paymentInstructions).toBeNull();
  });
});

describe("invoice PDF data — payments applied at download time", () => {
  it("shows no payments and the full balance when nothing is paid", () => {
    const data = build();
    expect(data.paidCents).toBe(0);
    expect(data.balanceDueCents).toBe(20000);
    expect(data.payments).toEqual([]);
  });

  it("lists a $50 payment and reduces the balance to $150", () => {
    const data = build([{ date: "2026-12-12", amount: "50.00" }]);
    expect(data.payments).toEqual([{ date: "2026-12-12", amountCents: 5000 }]);
    expect(data.paidCents).toBe(5000);
    expect(data.balanceDueCents).toBe(15000);
  });

  it("sums several payments, oldest first, and clamps the balance at zero", () => {
    const data = build([
      { date: "2026-12-20", amount: "100.00" },
      { date: "2026-12-12", amount: "50.00" },
    ]);
    expect(data.payments.map((p) => p.date)).toEqual(["2026-12-12", "2026-12-20"]);
    expect(data.paidCents).toBe(15000);
    expect(data.balanceDueCents).toBe(5000);

    const overpaid = build([{ date: "2026-12-12", amount: "250.00" }]);
    expect(overpaid.balanceDueCents).toBe(0);
  });

  it("builds fresh data from whatever payments exist now (no caching)", () => {
    const before = build([{ date: "2026-12-12", amount: "50.00" }]);
    const after = build([
      { date: "2026-12-12", amount: "50.00" },
      { date: "2026-12-13", amount: "150.00" },
    ]);
    expect(before.balanceDueCents).toBe(15000);
    expect(after.balanceDueCents).toBe(0);
    expect(after.paidCents).toBe(20000);
  });
});

describe("invoice PDF document", () => {
  it("renders a real PDF buffer with payments and payment instructions", async () => {
    const data = build([{ date: "2026-12-12", amount: "50.00" }]);
    const buffer = await renderToBuffer(
      createElement(InvoicePdfDocument, {
        data,
      }) as unknown as Parameters<typeof renderToBuffer>[0],
    );
    expect(buffer.length).toBeGreaterThan(500);
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
  });
});
