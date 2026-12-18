import { describe, expect, it } from "vitest";
import {
  NO_SET_ASIDE_MESSAGE,
  cashSurplus,
  setAsideMessage,
  suggestSetAside,
  sumCashOut,
} from "./cash";

describe("suggestSetAside", () => {
  it("suggests a percentage of a positive cash surplus", () => {
    expect(suggestSetAside(2000, 25)).toBe(500);
    expect(suggestSetAside(1234.56, 25)).toBe(308.64);
  });

  it("is $0.00 when cash surplus is zero", () => {
    expect(suggestSetAside(0, 25)).toBe(0);
  });

  it("is $0.00 — never negative — when cash surplus is negative", () => {
    expect(suggestSetAside(-1500, 25)).toBe(0);
    expect(suggestSetAside(-0.01, 30)).toBe(0);
    expect(suggestSetAside(-1500, 25)).toBeGreaterThanOrEqual(0);
  });

  it("is $0.00 when the rate is zero or invalid", () => {
    expect(suggestSetAside(1000, 0)).toBe(0);
    expect(suggestSetAside(1000, -10)).toBe(0);
    expect(suggestSetAside(Number.NaN, 25)).toBe(0);
  });

  it("never returns a negative amount for any surplus", () => {
    for (const surplus of [-100000, -1, -0.001, 0, 0.01, 1, 50000]) {
      expect(suggestSetAside(surplus, 25)).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("setAsideMessage", () => {
  it("explains the $0.00 set-aside when cash surplus is zero or negative", () => {
    expect(setAsideMessage(0)).toBe(NO_SET_ASIDE_MESSAGE);
    expect(setAsideMessage(-250)).toBe(NO_SET_ASIDE_MESSAGE);
    expect(NO_SET_ASIDE_MESSAGE).toBe(
      "No set-aside suggested from this period's cash surplus.",
    );
  });

  it("has no message when cash surplus is positive", () => {
    expect(setAsideMessage(0.01)).toBeNull();
    expect(setAsideMessage(500)).toBeNull();
  });
});

describe("cashSurplus", () => {
  it("is cash in minus cash out, rounded to cents", () => {
    expect(cashSurplus(1000, 400)).toBe(600);
    expect(cashSurplus(0.1 + 0.2, 0)).toBe(0.3);
    expect(cashSurplus(100, 350.5)).toBe(-250.5);
  });
});

describe("sumCashOut", () => {
  it("excludes expenses linked to another expense (same expense, link them)", () => {
    const expenses = [
      { amount: "42.80", linkedExpenseId: null },
      { amount: "42.80", linkedExpenseId: "expense-1" }, // linked duplicate
      { amount: "19.99", linkedExpenseId: null },
    ];
    expect(sumCashOut(expenses)).toBe(62.79);
  });

  it("counts an unlinked duplicate once when both were kept", () => {
    const expenses = [
      { amount: 10, linkedExpenseId: null },
      { amount: 10, linkedExpenseId: null },
    ];
    expect(sumCashOut(expenses)).toBe(20);
  });

  it("is zero with no expenses or only linked rows", () => {
    expect(sumCashOut([])).toBe(0);
    expect(sumCashOut([{ amount: "25.00", linkedExpenseId: "x" }])).toBe(0);
  });
});
