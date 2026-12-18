import { describe, expect, it } from "vitest";
import { generateObligations } from "./engine";
import { isComingUp, isOverdue, splitDeadlines } from "./grouping";
import type { ComplianceProfile, Obligation } from "./types";

const TODAY = "2026-12-18";

function make(overrides: Partial<Obligation>): Obligation {
  return {
    id: "rule:period",
    ruleKey: "rule",
    jurisdiction: "us-federal",
    title: "Test deadline",
    period: "2026",
    statutoryDate: "2026-12-18",
    dueDate: "2026-12-18",
    unresolved: false,
    status: "upcoming",
    sourceUrl: "https://www.irs.gov",
    lastChecked: "2026-12-15",
    explanation: "Test.",
    coverage: "complete",
    tags: [],
    notes: [],
    ...overrides,
  };
}

describe("deadline grouping (Home and /calendar)", () => {
  it("a future date is never Overdue, even with a stale overdue status", () => {
    const future = make({ dueDate: "2026-12-19", status: "overdue" });
    expect(isOverdue(future, TODAY)).toBe(false);
    expect(splitDeadlines([future], TODAY).overdue).toEqual([]);
  });

  it("tomorrow and later go under Coming up, not Overdue", () => {
    const items = [
      make({ id: "a", dueDate: "2026-12-19", status: "upcoming" }),
      make({ id: "b", dueDate: "2027-01-15", status: "upcoming" }),
      make({ id: "c", dueDate: "2026-12-25", status: "due_soon" }),
    ];
    const { overdue, comingUp } = splitDeadlines(items, TODAY);
    expect(overdue).toEqual([]);
    expect(comingUp.map((o) => o.id)).toEqual(["a", "b", "c"]);
    for (const item of comingUp) {
      expect(item.dueDate! >= TODAY).toBe(true);
    }
  });

  it("today itself is Coming up, not Overdue", () => {
    const today = make({ dueDate: TODAY, status: "due_soon" });
    expect(isOverdue(today, TODAY)).toBe(false);
    expect(isComingUp(today, TODAY)).toBe(true);
  });

  it("a past date that is not done goes under Overdue", () => {
    const past = make({ dueDate: "2026-12-15", status: "overdue" });
    expect(isOverdue(past, TODAY)).toBe(true);
    const { overdue, comingUp } = splitDeadlines([past], TODAY);
    expect(overdue).toHaveLength(1);
    expect(comingUp).toHaveLength(0);
  });

  it("a past date that is ticked done is in neither group", () => {
    const done = make({ dueDate: "2026-12-15", status: "done" });
    expect(isOverdue(done, TODAY)).toBe(false);
    expect(isComingUp(done, TODAY)).toBe(false);
  });

  it("a done item with a future date is not Coming up", () => {
    const done = make({ dueDate: "2027-01-15", status: "done" });
    expect(isComingUp(done, TODAY)).toBe(false);
  });

  it("unresolved tasks are in neither group", () => {
    const task = make({ dueDate: null, unresolved: true, status: "needs_info" });
    expect(isOverdue(task, TODAY)).toBe(false);
    expect(isComingUp(task, TODAY)).toBe(false);
  });

  it("every overdue item is dated before today and every coming-up item today or later", () => {
    const profile = {
      formation_state: "TX",
      operating_state: "TX",
      legal_structure: "llc",
      tax_treatment: "s_corp",
      gp_owned_by_natural_persons: null,
      owner_estimated_tax: "yes",
      has_employees: true,
      uses_payroll_provider: false,
      payroll_filing: "941_quarterly",
      deposit_schedule: "monthly",
      pays_contractors: true,
      collects_sales_tax: true,
      sales_tax_frequency: "monthly",
      tx_revenue_above_threshold: false,
      tx_franchise_tax_start_date: "2024-03-01",
      tx_franchise_tax_start_unknown: false,
    } as const satisfies ComplianceProfile;

    const obligations = generateObligations(profile, TODAY, { lookbackDays: 30 });
    const { overdue, comingUp } = splitDeadlines(obligations, TODAY);
    expect(overdue.length).toBeGreaterThan(0);
    expect(comingUp.length).toBeGreaterThan(0);
    for (const item of overdue) {
      expect(item.dueDate).toBeTruthy();
      expect(item.dueDate! < TODAY).toBe(true);
      expect(item.status).toBe("overdue");
    }
    for (const item of comingUp) {
      expect(item.dueDate! >= TODAY).toBe(true);
      expect(item.status === "upcoming" || item.status === "due_soon").toBe(true);
    }
    // Nothing dated is lost or in both groups.
    const dated = obligations.filter(
      (o) => !o.unresolved && o.dueDate && o.status !== "done",
    );
    expect(overdue.length + comingUp.length).toBe(dated.length);
  });
});
