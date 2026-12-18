import { describe, expect, it } from "vitest";
import {
  findFileDuplicate,
  findSimilarExpenses,
  vendorsSimilar,
  datesWithinWindow,
  normalizeVendor,
  type ExistingExpense,
} from "./duplicates";
import { hashBytes } from "./hash";
import {
  extractJsonObject,
  normalizeAmount,
  normalizeCategory,
  normalizeCurrency,
  normalizeDate,
  parseReceiptExtraction,
} from "./parse";

describe("receipt parsing", () => {
  it("reads a clean JSON reply", () => {
    const result = parseReceiptExtraction(
      '{"date":"2026-12-15","vendor":"Paper & Pine","amount":"42.80","currency":"$","category":"office"}',
    );
    expect(result).toEqual({
      date: "2026-12-15",
      vendor: "Paper & Pine",
      amount: "42.80",
      currency: "USD",
      category: "office",
    });
  });

  it("handles code fences and surrounding prose", () => {
    const reply = 'Here is the receipt:\n```json\n{"date":"12/15/2026","vendor":"Paper & Pine","amount":"$42.80","category":"Office supplies"}\n```';
    const result = parseReceiptExtraction(reply);
    expect(result.date).toBe("2026-12-15");
    expect(result.amount).toBe("42.80");
    expect(result.category).toBe("office");
  });

  it("returns nulls and 'other' for unusable replies", () => {
    const result = parseReceiptExtraction("I cannot read this image.");
    expect(result).toEqual({ date: null, vendor: null, amount: null, currency: null, category: "other" });
  });

  it("extracts the first JSON object", () => {
    expect(extractJsonObject('noise {"a":1} noise')).toEqual({ a: 1 });
    expect(extractJsonObject("[1,2]")).toBeNull();
  });
});

describe("normalizeDate", () => {
  it("accepts ISO, slash and US formats", () => {
    expect(normalizeDate("2026-12-15")).toBe("2026-12-15");
    expect(normalizeDate("12/15/2026")).toBe("2026-12-15");
    expect(normalizeDate("1/5/2027")).toBe("2027-01-05");
    expect(normalizeDate("2026/12/15")).toBe("2026-12-15");
  });

  it("rejects impossible or missing dates", () => {
    expect(normalizeDate("2026-02-30")).toBeNull();
    expect(normalizeDate("15/12/2026")).toBeNull();
    expect(normalizeDate("")).toBeNull();
    expect(normalizeDate(null)).toBeNull();
    expect(normalizeDate(20261215)).toBeNull();
  });
});

describe("normalizeAmount", () => {
  it("normalises currency strings to decimal dollars", () => {
    expect(normalizeAmount("42.8")).toBe("42.80");
    expect(normalizeAmount("$42.80")).toBe("42.80");
    expect(normalizeAmount("$1,234.56")).toBe("1234.56");
    expect(normalizeAmount(42.8)).toBe("42.80");
    expect(normalizeAmount("USD 12")).toBe("12.00");
  });

  it("rounds a third decimal half-up", () => {
    expect(normalizeAmount("42.805")).toBe("42.81");
    expect(normalizeAmount("42.804")).toBe("42.80");
  });

  it("rejects zero, negative and non-numeric amounts", () => {
    expect(normalizeAmount("0")).toBeNull();
    expect(normalizeAmount("-5.00")).toBeNull();
    expect(normalizeAmount("forty dollars")).toBeNull();
    expect(normalizeAmount(null)).toBeNull();
  });
});

describe("normalizeCategory", () => {
  it("maps to the brief's 12 categories", () => {
    expect(normalizeCategory("office")).toBe("office");
    expect(normalizeCategory("Office supplies")).toBe("office");
    expect(normalizeCategory("car_truck")).toBe("car_truck");
    expect(normalizeCategory("Contract Labor")).toBe("contract_labor");
    expect(normalizeCategory("Meals")).toBe("meals");
    expect(normalizeCategory("marketing")).toBe("advertising");
    expect(normalizeCategory("something else")).toBe("other");
  });
});

describe("file hash duplicate detection", () => {
  it("produces a stable SHA-256 hex digest", () => {
    const a = hashBytes(new TextEncoder().encode("receipt bytes"));
    const b = hashBytes(new TextEncoder().encode("receipt bytes"));
    const c = hashBytes(new TextEncoder().encode("other bytes"));
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });

  it("finds the earlier expense with the same file hash", () => {
    const existing = [
      { id: "1", file_hash: "aaa" },
      { id: "2", file_hash: "bbb" },
    ];
    expect(findFileDuplicate(existing, "bbb")?.id).toBe("2");
    expect(findFileDuplicate(existing, "ccc")).toBeNull();
  });
});

describe("vendor similarity", () => {
  it("normalises case, accents, punctuation and &", () => {
    expect(normalizeVendor("Paper & Pine")).toBe("paper and pine");
    expect(normalizeVendor("Riverbend Café, LLC")).toBe("riverbend cafe llc");
  });

  it("treats close variants as similar", () => {
    expect(vendorsSimilar("Paper & Pine", "Paper and Pine")).toBe(true);
    expect(vendorsSimilar("Riverbend Café", "Riverbend Cafe")).toBe(true);
    expect(vendorsSimilar("Paper & Pine", "Pine Paper Co")).toBe(true);
    expect(vendorsSimilar("Staples", "Staples #123")).toBe(true);
  });

  it("treats unrelated vendors as different", () => {
    expect(vendorsSimilar("Paper & Pine", "Office Depot")).toBe(false);
    expect(vendorsSimilar("Shell", "Starbucks")).toBe(false);
    expect(vendorsSimilar("", "Staples")).toBe(false);
  });
});

describe("similar expense detection (same amount, date within 3 days, similar vendor)", () => {
  const existing: ExistingExpense[] = [
    { id: "a", vendor: "Paper & Pine", date: "2026-12-15", amountCents: 4280 },
    { id: "b", vendor: "Office Depot", date: "2026-12-14", amountCents: 4280 },
    { id: "c", vendor: "Paper & Pine", date: "2026-12-10", amountCents: 4280 },
    { id: "d", vendor: "Paper & Pine", date: "2026-12-15", amountCents: 9999 },
  ];

  it("flags the same amount, within 3 days, similar vendor", () => {
    const matches = findSimilarExpenses(existing, {
      vendor: "Paper and Pine",
      date: "2026-12-17",
      amountCents: 4280,
    });
    expect(matches.map((m) => m.id)).toEqual(["a"]);
  });

  it("allows a difference of exactly 3 days", () => {
    expect(datesWithinWindow("2026-12-15", "2026-12-18")).toBe(true);
    expect(datesWithinWindow("2026-12-15", "2026-12-19")).toBe(false);
  });

  it("ignores different amounts and different vendors", () => {
    const matches = findSimilarExpenses(existing, {
      vendor: "Paper & Pine",
      date: "2026-12-15",
      amountCents: 4281,
    });
    expect(matches).toEqual([]);
  });

  it("finds nothing when there are no existing expenses", () => {
    expect(
      findSimilarExpenses([], { vendor: "Paper & Pine", date: "2026-12-15", amountCents: 4280 }),
    ).toEqual([]);
  });
});

describe("currency parsing", () => {
  it("maps dollar forms to USD and keeps ISO codes, null when absent", () => {
    expect(normalizeCurrency("$")).toBe("USD");
    expect(normalizeCurrency("usd")).toBe("USD");
    expect(normalizeCurrency("US dollars")).toBe("USD");
    expect(normalizeCurrency("eur")).toBe("EUR");
    expect(normalizeCurrency("")).toBeNull();
    expect(normalizeCurrency(null)).toBeNull();
    expect(normalizeCurrency("dollars?")).toBeNull();
  });
});
