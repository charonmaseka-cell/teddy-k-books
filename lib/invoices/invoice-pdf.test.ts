import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { InvoicePdfDocument, type InvoicePdfData } from "./invoice-pdf";

const data: InvoicePdfData = {
  business: {
    name: "Maple & Main Bakery LLC",
    address: "100 Fictional Ave, Austin, TX",
    email: "hello@mapleandmain.example",
    paymentInstructions: "Pay by check to the address above within 30 days.",
  },
  customer: {
    name: "Riverbend Café",
    email: "orders@riverbend.example",
    address: "12 Example Street, Austin, TX",
  },
  invoice: {
    number: "INV-0001",
    issueDate: "2026-12-10",
    dueDate: "2027-01-09",
  },
  lines: [
    { description: "Weekly bread delivery", quantity: "2", unitPriceCents: 60000, amountCents: 120000 },
  ],
  subtotalCents: 120000,
  totalCents: 120000,
  balanceDueCents: 120000,
};

describe("invoice PDF", () => {
  it("renders a real PDF buffer", async () => {
    const buffer = await renderToBuffer(
      createElement(InvoicePdfDocument, {
        data,
      }) as unknown as Parameters<typeof renderToBuffer>[0],
    );
    expect(buffer.length).toBeGreaterThan(500);
    expect(buffer.subarray(0, 5).toString()).toBe("%PDF-");
  });
});
