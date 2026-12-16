import { describe, expect, it } from "vitest";
import { formatDate, formatMoney } from "./format";

describe("formatDate (BRIEF section 9: MM/DD/YYYY)", () => {
  it("formats ISO dates as MM/DD/YYYY", () => {
    expect(formatDate("2027-01-15")).toBe("01/15/2027");
    expect(formatDate("2026-12-05")).toBe("12/05/2026");
  });

  it("handles null, empty and timestamps", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDate(undefined)).toBe("—");
    expect(formatDate("2027-05-17T00:00:00Z")).toBe("05/17/2027");
  });
});

describe("formatMoney (USD)", () => {
  it("formats dollars with two decimals", () => {
    expect(formatMoney(11470)).toBe("$11,470.00");
    expect(formatMoney("2867.5")).toBe("$2,867.50");
    expect(formatMoney(0)).toBe("$0.00");
  });

  it("falls back to zero for null and non-numeric input", () => {
    expect(formatMoney(null)).toBe("$0.00");
    expect(formatMoney("n/a")).toBe("$0.00");
  });
});
