import { describe, expect, it } from "vitest";
import { formatDate, formatMoney, isHttpUrl, safeHttpUrl } from "./format";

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

describe("isHttpUrl / safeHttpUrl (source_url link safety)", () => {
  it("accepts only http and https URLs", () => {
    expect(isHttpUrl("https://comptroller.texas.gov/taxes/sales/")).toBe(true);
    expect(isHttpUrl("http://example.com/deadline")).toBe(true);
    expect(isHttpUrl("  https://example.com  ")).toBe(true);
  });

  it("rejects other schemes, relative paths and junk", () => {
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("data:text/html,hi")).toBe(false);
    expect(isHttpUrl("ftp://example.com/file")).toBe(false);
    expect(isHttpUrl("mailto:someone@example.com")).toBe(false);
    expect(isHttpUrl("/relative/path")).toBe(false);
    expect(isHttpUrl("not a url")).toBe(false);
    expect(isHttpUrl("")).toBe(false);
    expect(isHttpUrl(null)).toBe(false);
    expect(isHttpUrl(undefined)).toBe(false);
  });

  it("returns the trimmed URL or null", () => {
    expect(safeHttpUrl(" https://example.com ")).toBe("https://example.com");
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
  });
});
