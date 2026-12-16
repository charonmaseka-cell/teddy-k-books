import { describe, expect, it } from "vitest";
import {
  BOI_NOTE,
  PAYROLL_COVERAGE_GAPS,
  PAYROLL_PARTIAL_COVERAGE_LABEL,
  PACKS,
  adjustFederalDate,
  adjustTexasDate,
  computeStatus,
  generateObligations,
  getNotices,
  getPayrollNotice,
  isFederalHoliday,
  isTexasHoliday,
  isTexasFranchiseTaxableEntity,
  usFederalPack,
  usTexasPack,
  type ComplianceProfile,
  type Obligation,
  type ObligationStatusRecord,
} from "./engine";

const TODAY = "2026-12-15";

/** Fictional demo business: Maple & Main Bakery LLC, Austin TX, LLC taxed as S corp. */
const mapleAndMain: ComplianceProfile = {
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
};

const solePropTx: ComplianceProfile = {
  formation_state: "TX",
  operating_state: "TX",
  legal_structure: "sole_proprietorship",
  tax_treatment: "schedule_c",
  owner_estimated_tax: "yes",
  has_employees: false,
  pays_contractors: false,
  collects_sales_tax: false,
  tx_revenue_above_threshold: null,
  tx_franchise_tax_start_date: null,
  tx_franchise_tax_start_unknown: false,
};

const gpTxNaturalPersons: ComplianceProfile = {
  ...solePropTx,
  legal_structure: "general_partnership",
  tax_treatment: "partnership",
  gp_owned_by_natural_persons: true,
};

const gpTxNotNaturalPersons: ComplianceProfile = {
  ...gpTxNaturalPersons,
  gp_owned_by_natural_persons: false,
  tx_revenue_above_threshold: false,
  tx_franchise_tax_start_date: "2024-01-15",
};

function byId(obligations: Obligation[], id: string): Obligation | undefined {
  return obligations.find((o) => o.id === id);
}

function ids(obligations: Obligation[]): string[] {
  return obligations.map((o) => o.id);
}

describe("BRIEF 6.7 — required date cases", () => {
  it("Form 941 for Q4 2026 is due Feb 1, 2027 (Jan 31 is a Sunday)", () => {
    const obligations = generateObligations(mapleAndMain, TODAY);
    const item = byId(obligations, "federal-941:2026-Q4");
    expect(item?.statutoryDate).toBe("2027-01-31");
    expect(item?.dueDate).toBe("2027-02-01");
  });

  it("Form 941 for Q2 2027 is due Aug 2, 2027 (Jul 31 is a Saturday)", () => {
    const obligations = generateObligations(mapleAndMain, TODAY);
    const item = byId(obligations, "federal-941:2027-Q2");
    expect(item?.statutoryDate).toBe("2027-07-31");
    expect(item?.dueDate).toBe("2027-08-02");
  });

  it("Forms 1065 and 1120-S for 2026 are due Mar 15, 2027", () => {
    const partnership = generateObligations(
      { ...mapleAndMain, legal_structure: "general_partnership", tax_treatment: "partnership", gp_owned_by_natural_persons: false },
      TODAY,
    );
    expect(byId(partnership, "federal-1065:2026")?.dueDate).toBe("2027-03-15");

    const sCorp = generateObligations(mapleAndMain, TODAY);
    expect(byId(sCorp, "federal-1120-s:2026")?.dueDate).toBe("2027-03-15");
  });

  it("Forms 1040 and 1120 for 2026 are due Apr 15, 2027", () => {
    const scheduleC = generateObligations(solePropTx, TODAY);
    expect(byId(scheduleC, "federal-1040-schedule-c:2026")?.dueDate).toBe("2027-04-15");

    const cCorp = generateObligations({ ...mapleAndMain, tax_treatment: "c_corp" }, TODAY);
    expect(byId(cCorp, "federal-1120:2026")?.dueDate).toBe("2027-04-15");
  });

  it("4th-quarter 2026 personal estimated tax is due Jan 15, 2027", () => {
    const obligations = generateObligations(mapleAndMain, TODAY);
    const item = byId(obligations, "federal-1040-es:2026-Q4");
    expect(item?.statutoryDate).toBe("2027-01-15");
    expect(item?.dueDate).toBe("2027-01-15");
  });

  it("Emancipation Day: April 15, 2023 (Sat) with April 16 (Sun) observed Monday the 17th → due Tuesday, April 18, 2023", () => {
    expect(isFederalHoliday("2023-04-17")).toBe(true);
    expect(adjustFederalDate("2023-04-15")).toBe("2023-04-18");
  });

  it("Texas: the 2027 franchise/PIR due date is Monday, May 17, 2027 (May 15 is a Saturday)", () => {
    expect(adjustTexasDate("2027-05-15")).toBe("2027-05-17");
    const obligations = generateObligations(mapleAndMain, TODAY);
    const pir = byId(obligations, "tx-pir:2027");
    expect(pir?.statutoryDate).toBe("2027-05-15");
    expect(pir?.dueDate).toBe("2027-05-17");
  });

  it("An LLC taxed as an S corp in Texas, under the threshold, with employees", () => {
    const obligations = generateObligations(mapleAndMain, TODAY);
    const all = ids(obligations);

    // Gets 1120-S, 941s, 940, W-2s and a PIR.
    expect(all).toContain("federal-1120-s:2026");
    expect(all.some((id) => id.startsWith("federal-941:"))).toBe(true);
    expect(all).toContain("federal-940:2026");
    expect(all).toContain("federal-w-2:2026");
    expect(all).toContain("tx-pir:2027");

    // Not OIR, not a franchise tax report.
    expect(all.some((id) => id.startsWith("tx-oir:"))).toBe(false);
    expect(all.some((id) => id.startsWith("tx-franchise-report:"))).toBe(false);

    // Gets 1040-ES when the owner said Yes or Not sure.
    expect(all.some((id) => id.startsWith("federal-1040-es:"))).toBe(true);
    const notSure = generateObligations(
      { ...mapleAndMain, owner_estimated_tax: "not_sure" },
      TODAY,
    );
    expect(ids(notSure).some((id) => id.startsWith("federal-1040-es:"))).toBe(true);
    expect(byId(notSure, "federal-1040-es:2026-Q4")?.tags).toContain("confirm-with-cpa");
    const noEstimates = generateObligations(
      { ...mapleAndMain, owner_estimated_tax: "no" },
      TODAY,
    );
    expect(ids(noEstimates).some((id) => id.startsWith("federal-1040-es:"))).toBe(false);

    // Gets no BOI item in the obligations.
    expect(all.some((id) => id.toLowerCase().includes("boi"))).toBe(false);
  });

  it("A state not in a pack: owner-entered date is returned unchanged, even on a weekend", () => {
    const obligations = generateObligations(solePropTx, TODAY, {
      ownerEntered: [
        { key: "ca-annual-report", title: "California Statement of Information", date: "2027-01-16" },
      ],
    });
    const item = byId(obligations, "owner-entered:ca-annual-report");
    expect(item?.jurisdiction).toBe("owner-entered");
    expect(item?.dueDate).toBe("2027-01-16"); // a Saturday — not moved
    expect(item?.statutoryDate).toBe("2027-01-16");
  });
});

describe("RULE_NOTES §1 — Texas taxable-entity applicability", () => {
  it("an ordinary sole proprietorship in Texas gets no franchise report, PIR or OIR", () => {
    expect(isTexasFranchiseTaxableEntity(solePropTx)).toBe(false);
    const all = ids(generateObligations(solePropTx, TODAY));
    expect(all.some((id) => id.startsWith("tx-"))).toBe(false);
  });

  it("an ordinary sole proprietorship still gets a sales tax return if it collects sales tax", () => {
    const all = ids(
      generateObligations(
        { ...solePropTx, collects_sales_tax: true, sales_tax_frequency: "quarterly" },
        TODAY,
      ),
    );
    expect(all.some((id) => id.startsWith("tx-sales-tax:"))).toBe(true);
    expect(all.some((id) => id.startsWith("tx-pir:") || id.startsWith("tx-oir:"))).toBe(false);
  });

  it("a general partnership owned entirely by natural persons gets no franchise report, PIR or OIR", () => {
    expect(isTexasFranchiseTaxableEntity(gpTxNaturalPersons)).toBe(false);
    const all = ids(generateObligations(gpTxNaturalPersons, TODAY));
    expect(all.some((id) => id.startsWith("tx-franchise") || id.startsWith("tx-pir") || id.startsWith("tx-oir"))).toBe(false);
  });

  it("a general partnership not owned entirely by natural persons, under the threshold, gets an OIR — not a PIR", () => {
    expect(isTexasFranchiseTaxableEntity(gpTxNotNaturalPersons)).toBe(true);
    const obligations = generateObligations(gpTxNotNaturalPersons, TODAY);
    expect(byId(obligations, "tx-oir:2027")?.dueDate).toBe("2027-05-17");
    expect(ids(obligations).some((id) => id.startsWith("tx-pir:"))).toBe(false);
    expect(ids(obligations).some((id) => id.startsWith("tx-franchise-report:"))).toBe(false);
  });

  it("a single-member LLC taxed under Schedule C is still a Texas taxable entity and gets a PIR under the threshold", () => {
    const singleMemberLlc: ComplianceProfile = {
      ...solePropTx,
      legal_structure: "llc",
      tax_treatment: "schedule_c",
      tx_revenue_above_threshold: false,
      tx_franchise_tax_start_date: "2023-05-01",
    };
    expect(isTexasFranchiseTaxableEntity(singleMemberLlc)).toBe(true);
    const all = ids(generateObligations(singleMemberLlc, TODAY));
    expect(all).toContain("tx-pir:2027");
    expect(all.some((id) => id.startsWith("tx-oir:"))).toBe(false);
    expect(all).toContain("federal-1040-schedule-c:2026");
  });

  it("an above-threshold Texas taxable entity gets the franchise tax report + PIR/OIR", () => {
    const obligations = generateObligations(
      { ...mapleAndMain, tx_revenue_above_threshold: true },
      TODAY,
    );
    expect(byId(obligations, "tx-franchise-report:2027")?.dueDate).toBe("2027-05-17");
    expect(ids(obligations).some((id) => id.startsWith("tx-pir:") || id.startsWith("tx-oir:"))).toBe(false);
  });

  it("a taxable entity with no threshold answer gets an explicit unresolved task instead of a date", () => {
    const obligations = generateObligations(
      { ...mapleAndMain, tx_revenue_above_threshold: null },
      TODAY,
    );
    const task = byId(obligations, "tx-franchise-classification:revenue-threshold-unknown");
    expect(task?.unresolved).toBe(true);
    expect(task?.dueDate).toBeNull();
    expect(task?.status).toBe("needs_info");
    expect(ids(obligations).some((id) => /^tx-(pir|oir|franchise-report):/.test(id))).toBe(false);
  });
});

describe("RULE_NOTES §3 — Texas first annual report", () => {
  it("a business that first became subject in 2026 gets its first report on May 17, 2027 — formation in the current year does not suppress it", () => {
    const obligations = generateObligations(
      { ...mapleAndMain, tx_franchise_tax_start_date: "2026-01-20" },
      TODAY,
    );
    const first = byId(obligations, "tx-pir:2027");
    expect(first?.dueDate).toBe("2027-05-17");
    expect(first?.tags).toContain("first-report");
    expect(first?.notes.join(" ")).toMatch(/First annual report/);
  });

  it("does not produce a report for a year before the first-report year", () => {
    const obligations = generateObligations(
      { ...mapleAndMain, tx_franchise_tax_start_date: "2026-01-20" },
      "2025-12-15",
    );
    // 2026 is the year it became subject; the first report is in 2027, so nothing in the 2026 window.
    expect(ids(obligations).some((id) => id.startsWith("tx-pir:"))).toBe(false);
  });

  it("a known start date in an earlier year gives normal annual reports (not tagged first-report)", () => {
    const obligations = generateObligations(mapleAndMain, TODAY);
    const item = byId(obligations, "tx-pir:2027");
    expect(item?.tags).not.toContain("first-report");
  });

  it("an unknown start date gives a confirmation task with the official source and no invented date", () => {
    const obligations = generateObligations(
      {
        ...mapleAndMain,
        tx_franchise_tax_start_date: null,
        tx_franchise_tax_start_unknown: true,
      },
      TODAY,
    );
    const task = byId(obligations, "tx-pir:start-date-unknown");
    expect(task?.unresolved).toBe(true);
    expect(task?.dueDate).toBeNull();
    expect(task?.status).toBe("needs_info");
    expect(task?.sourceUrl).toMatch(/^https:\/\/comptroller\.texas\.gov\//);
    expect(task?.resolution).toBeTruthy();
    expect(ids(obligations).some((id) => /^tx-(pir|oir|franchise-report):\d/.test(id))).toBe(false);
  });
});

describe("RULE_NOTES §2 and BRIEF 6.4 — payroll is partial coverage", () => {
  it("every payroll item is marked coverage: partial", () => {
    const obligations = generateObligations(mapleAndMain, TODAY);
    const payrollItems = obligations.filter((o) => o.tags.includes("payroll"));
    expect(payrollItems.length).toBeGreaterThan(0);
    for (const item of payrollItems) expect(item.coverage).toBe("partial");
  });

  it("non-payroll items are complete coverage", () => {
    const obligations = generateObligations(mapleAndMain, TODAY);
    for (const item of obligations) {
      if (!item.tags.includes("payroll") && item.jurisdiction !== "owner-entered") {
        expect(item.coverage).toBe("complete");
      }
    }
  });

  it("lists the gaps explicitly, not just a disclaimer", () => {
    const notice = getPayrollNotice(mapleAndMain);
    expect(notice?.label).toBe(PAYROLL_PARTIAL_COVERAGE_LABEL);
    expect(notice?.gaps).toBe(PAYROLL_COVERAGE_GAPS);
    const joined = PAYROLL_COVERAGE_GAPS.join(" | ").toLowerCase();
    expect(joined).toContain("semiweekly");
    expect(joined).toContain("next-day");
    expect(joined).toContain("futa");
    expect(joined).toContain("state payroll and unemployment");
  });

  it("labels payroll items 'Usually handled by your payroll provider: confirm' when a provider is used", () => {
    const withProvider = { ...mapleAndMain, uses_payroll_provider: true };
    expect(getPayrollNotice(withProvider)?.providerNote).toBe(
      "Usually handled by your payroll provider: confirm",
    );
    const item = byId(generateObligations(withProvider, TODAY), "federal-941:2026-Q4");
    expect(item?.tags).toContain("payroll-provider");
    expect(item?.notes).toContain("Usually handled by your payroll provider: confirm");
    expect(getPayrollNotice(mapleAndMain)?.providerNote).toBeNull();
  });

  it("shows no payroll notice for a business with no employees", () => {
    expect(getPayrollNotice(solePropTx)).toBeNull();
  });

  it("a semiweekly depositor gets no monthly deposit dates (the gap is listed instead)", () => {
    const obligations = generateObligations(
      { ...mapleAndMain, deposit_schedule: "semiweekly" },
      TODAY,
    );
    expect(ids(obligations).some((id) => id.startsWith("federal-payroll-deposits:"))).toBe(false);
    expect(PAYROLL_COVERAGE_GAPS.join(" ").toLowerCase()).toContain("semiweekly");
  });

  it("an employer with no deposit schedule gets an unresolved task rather than a complete label", () => {
    const obligations = generateObligations(
      { ...mapleAndMain, deposit_schedule: null },
      TODAY,
    );
    const task = byId(obligations, "federal-payroll-deposits:schedule-unknown");
    expect(task?.unresolved).toBe(true);
    expect(task?.status).toBe("needs_info");
  });

  it("Form 944 annual filer gets Form 944 (Feb 1, 2027) and no Form 941", () => {
    const obligations = generateObligations(
      { ...mapleAndMain, payroll_filing: "944_annual" },
      TODAY,
    );
    expect(byId(obligations, "federal-944:2026")?.dueDate).toBe("2027-02-01");
    expect(ids(obligations).some((id) => id.startsWith("federal-941:"))).toBe(false);
  });
});

describe("federal rules by tax treatment", () => {
  it("C corporation: corporate estimates, Form 1120, no personal 1040-ES and no Schedule C", () => {
    const obligations = generateObligations(
      { ...mapleAndMain, tax_treatment: "c_corp", owner_estimated_tax: "yes" },
      TODAY,
    );
    const all = ids(obligations);
    expect(all).toContain("federal-1120-w:2027-Q1");
    expect(all).toContain("federal-1120-w:2027-Q2");
    expect(all).toContain("federal-1120-w:2027-Q3");
    expect(all).toContain("federal-1120-w:2027-Q4");
    expect(byId(obligations, "federal-1120-w:2027-Q4")?.dueDate).toBe("2027-12-15");
    expect(all).toContain("federal-1120:2026");
    expect(all.some((id) => id.startsWith("federal-1040-es:"))).toBe(false);
    expect(all.some((id) => id.startsWith("federal-1040-schedule-c:"))).toBe(false);
  });

  it("1099-NEC, W-2 and Form 940 all move from Sunday Jan 31, 2027 to Monday Feb 1, 2027", () => {
    const obligations = generateObligations(mapleAndMain, TODAY);
    expect(byId(obligations, "federal-1099-nec:2026")?.dueDate).toBe("2027-02-01");
    expect(byId(obligations, "federal-w-2:2026")?.dueDate).toBe("2027-02-01");
    expect(byId(obligations, "federal-940:2026")?.dueDate).toBe("2027-02-01");
  });

  it("no 1099-NEC when the business does not pay contractors", () => {
    const all = ids(generateObligations({ ...mapleAndMain, pays_contractors: false }, TODAY));
    expect(all.some((id) => id.startsWith("federal-1099-nec:"))).toBe(false);
  });

  it("monthly payroll deposits are due on the 15th of the following month", () => {
    const obligations = generateObligations(mapleAndMain, TODAY);
    expect(byId(obligations, "federal-payroll-deposits:2026-11")?.dueDate).toBe("2026-12-15");
    expect(byId(obligations, "federal-payroll-deposits:2026-12")?.dueDate).toBe("2027-01-15");
  });

  it("extension notes sit on the return items themselves", () => {
    const obligations = generateObligations(mapleAndMain, TODAY);
    expect(byId(obligations, "federal-1120-s:2026")?.notes.join(" ")).toContain("Form 7004");
    const cCorp = generateObligations({ ...mapleAndMain, tax_treatment: "c_corp" }, TODAY);
    expect(byId(cCorp, "federal-1120:2026")?.notes.join(" ")).toContain("Form 7004");
    const soleProp = generateObligations(solePropTx, TODAY);
    expect(byId(soleProp, "federal-1040-schedule-c:2026")?.notes.join(" ")).toContain("Form 4868");
  });
});

describe("Texas sales tax", () => {
  it("monthly: 20th of the following month, moved to the next business day", () => {
    const obligations = generateObligations(mapleAndMain, TODAY);
    // Nov 2026 return: Dec 20, 2026 is a Sunday → Monday Dec 21, 2026.
    expect(byId(obligations, "tx-sales-tax:2026-11")?.dueDate).toBe("2026-12-21");
    // Dec 2026 return: Jan 20, 2027 (Wednesday).
    expect(byId(obligations, "tx-sales-tax:2026-12")?.dueDate).toBe("2027-01-20");
  });

  it("quarterly and annual frequencies follow the profile", () => {
    const quarterly = generateObligations(
      { ...mapleAndMain, sales_tax_frequency: "quarterly" },
      TODAY,
    );
    expect(byId(quarterly, "tx-sales-tax:2026-Q4")?.dueDate).toBe("2027-01-20");
    const annual = generateObligations(
      { ...mapleAndMain, sales_tax_frequency: "annual" },
      TODAY,
    );
    expect(byId(annual, "tx-sales-tax:2026")?.dueDate).toBe("2027-01-20");
  });

  it("no sales tax return when the business does not collect sales tax", () => {
    const all = ids(generateObligations({ ...mapleAndMain, collects_sales_tax: false }, TODAY));
    expect(all.some((id) => id.startsWith("tx-sales-tax:"))).toBe(false);
  });

  it("a Florida LLC that collects sales tax gets no Texas items at all", () => {
    const floridaLlc: ComplianceProfile = {
      ...mapleAndMain,
      formation_state: "FL",
      operating_state: "FL",
      collects_sales_tax: true,
      sales_tax_frequency: "monthly",
    };
    const all = ids(generateObligations(floridaLlc, TODAY));
    expect(all.some((id) => id.startsWith("tx-"))).toBe(false);
    expect(all.length).toBeGreaterThan(0); // federal items still generated
  });

  it("a business formed in Texas but operating in Florida gets a PIR but no Texas sales tax return", () => {
    const txFormedFlOperating: ComplianceProfile = {
      ...mapleAndMain,
      formation_state: "TX",
      operating_state: "FL",
      collects_sales_tax: true,
      sales_tax_frequency: "monthly",
    };
    const obligations = generateObligations(txFormedFlOperating, TODAY);
    const all = ids(obligations);
    expect(all).toContain("tx-pir:2027");
    expect(all.some((id) => id.startsWith("tx-sales-tax:"))).toBe(false);
    expect(all.some((id) => id.startsWith("tx-oir:") || id.startsWith("tx-franchise-report:"))).toBe(false);
  });

  it("a business operating in Texas but formed elsewhere gets Texas sales tax dates", () => {
    const all = ids(
      generateObligations(
        { ...mapleAndMain, formation_state: "DE", operating_state: "TX" },
        TODAY,
      ),
    );
    expect(all.some((id) => id.startsWith("tx-sales-tax:"))).toBe(true);
  });
});

describe("holiday calendars and business-day rules are separate per pack", () => {
  it("federal: fixed-date holidays observed Friday when Saturday, Monday when Sunday", () => {
    // July 4, 2026 is a Saturday → observed Friday July 3, 2026; a due date on
    // the Saturday still moves past the weekend to Monday July 6.
    expect(isFederalHoliday("2026-07-03")).toBe(true);
    expect(adjustFederalDate("2026-07-04")).toBe("2026-07-06");
    // Dec 25, 2027 is a Saturday → observed Friday Dec 24, 2027.
    expect(isFederalHoliday("2027-12-24")).toBe(true);
    // Jan 1, 2028 is a Saturday → observed Friday Dec 31, 2027.
    expect(isFederalHoliday("2027-12-31")).toBe(true);
  });

  it("federal: moving holidays and D.C. Emancipation Day", () => {
    expect(isFederalHoliday("2027-01-18")).toBe(true); // MLK Day, 3rd Mon Jan
    expect(isFederalHoliday("2027-02-15")).toBe(true); // Washington's Birthday
    expect(isFederalHoliday("2027-05-31")).toBe(true); // Memorial Day, last Mon May
    expect(isFederalHoliday("2027-09-06")).toBe(true); // Labor Day
    expect(isFederalHoliday("2027-10-11")).toBe(true); // Columbus Day
    expect(isFederalHoliday("2027-11-25")).toBe(true); // Thanksgiving, 4th Thu Nov
    expect(isFederalHoliday("2027-04-16")).toBe(true); // Emancipation Day (Friday)
    expect(isFederalHoliday("2027-06-18")).toBe(true); // Juneteenth 2027 is Saturday → Friday
    expect(isFederalHoliday("2027-04-21")).toBe(false); // San Jacinto Day is not federal
  });

  it("Texas: federal legal holiday list WITHOUT D.C. Emancipation Day (Comptroller due-dates rule)", () => {
    expect(isTexasHoliday("2027-10-11")).toBe(true); // Columbus Day is a federal legal holiday
    expect(isTexasHoliday("2027-05-31")).toBe(true); // Memorial Day
    expect(isTexasHoliday("2027-06-18")).toBe(true); // Juneteenth 2027 is Saturday → observed Friday
    expect(isTexasHoliday("2027-04-21")).toBe(false); // San Jacinto Day is a state-office holiday, not a federal legal holiday
    expect(isTexasHoliday("2027-04-16")).toBe(false); // D.C. Emancipation Day is IRS-only
    expect(usTexasPack.businessDaySourceUrl).toBe(
      "https://comptroller.texas.gov/taxes/file-pay/due-dates.php",
    );
  });

  it("each pack applies only its own calendar", () => {
    // 2027-04-16 (Fri): D.C. Emancipation Day moves federal dates, not Texas dates.
    expect(usFederalPack.adjust("2027-04-16")).toBe("2027-04-19");
    expect(usTexasPack.adjust("2027-04-16")).toBe("2027-04-16");
    // Federal legal holidays move both packs.
    expect(usFederalPack.adjust("2027-10-11")).toBe("2027-10-12");
    expect(usTexasPack.adjust("2027-10-11")).toBe("2027-10-12");
    // San Jacinto Day moves neither.
    expect(usFederalPack.adjust("2027-04-21")).toBe("2027-04-21");
    expect(usTexasPack.adjust("2027-04-21")).toBe("2027-04-21");
  });

  it("a weekend date moves to Monday unless Monday is a holiday", () => {
    expect(adjustFederalDate("2027-05-15")).toBe("2027-05-17"); // Saturday → Monday
    expect(adjustTexasDate("2027-05-15")).toBe("2027-05-17");
    expect(adjustFederalDate("2027-06-19")).toBe("2027-06-21"); // Saturday, observed Friday; weekend → Mon
  });
});

describe("rule metadata", () => {
  const rules = PACKS.flatMap((pack) => pack.rules.map((rule) => ({ pack, rule })));

  it("has unique rule keys across packs", () => {
    const keys = rules.map(({ rule }) => rule.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("every rule carries sourceUrl, lastChecked, explanation and coverage", () => {
    for (const { pack, rule } of rules) {
      expect(rule.jurisdiction).toBe(pack.id);
      expect(rule.key).toBeTruthy();
      expect(rule.title).toBeTruthy();
      expect(rule.sourceUrl).toMatch(/^https:\/\//);
      expect(rule.lastChecked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(rule.explanation.split(".").filter((s) => s.trim()).length).toBeGreaterThanOrEqual(2);
      expect(["complete", "partial"]).toContain(rule.coverage);
      expect(typeof rule.appliesWhen).toBe("function");
      expect(typeof rule.dueDates).toBe("function");
    }
  });

  it("every generated obligation carries its rule's source, last-checked date, explanation and coverage", () => {
    const obligations = generateObligations(mapleAndMain, TODAY);
    expect(obligations.length).toBeGreaterThan(0);
    for (const item of obligations) {
      expect(item.sourceUrl).toMatch(/^https:\/\//);
      expect(item.lastChecked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(item.explanation.length).toBeGreaterThan(20);
      expect(["complete", "partial"]).toContain(item.coverage);
    }
  });

  it("BOI note is a notice, not an obligation, with the official link and last-checked date", () => {
    expect(BOI_NOTE.message).toBe("You don't need to file this anymore.");
    expect(BOI_NOTE.sourceUrl).toBe("https://www.fincen.gov/boi");
    expect(BOI_NOTE.lastChecked).toBe("2026-12-15");
    expect(getNotices(mapleAndMain)).toHaveLength(1);
  });
});

describe("window, sorting and status", () => {
  it("generates only obligations inside the next 12 months", () => {
    const obligations = generateObligations(mapleAndMain, TODAY);
    for (const item of obligations) {
      if (item.dueDate) {
        expect(item.dueDate >= "2026-12-15").toBe(true);
        expect(item.dueDate <= "2027-12-15").toBe(true);
      }
    }
  });

  it("sorts by due date with unresolved tasks last", () => {
    const obligations = generateObligations(
      { ...mapleAndMain, tx_franchise_tax_start_unknown: true, tx_franchise_tax_start_date: null },
      TODAY,
    );
    const dated = obligations.filter((o) => !o.unresolved);
    const dates = dated.map((o) => o.dueDate as string);
    expect([...dates].sort()).toEqual(dates);
    expect(obligations[obligations.length - 1].unresolved).toBe(true);
  });

  it("computes upcoming, due soon (≤14 days), overdue, done and override", () => {
    const base = { dueDate: "2027-01-15", unresolved: false };
    expect(computeStatus(base, "2026-12-15")).toBe("upcoming"); // 31 days
    expect(computeStatus(base, "2027-01-01")).toBe("due_soon"); // exactly 14 days
    expect(computeStatus(base, "2026-12-31")).toBe("upcoming"); // 15 days
    expect(computeStatus(base, "2027-01-16")).toBe("overdue");
    expect(computeStatus(base, "2027-01-15")).toBe("due_soon"); // due today

    const done: ObligationStatusRecord = { status: "done" };
    expect(computeStatus(base, "2027-02-01", done)).toBe("done");

    const override: ObligationStatusRecord = { overrideDate: "2027-03-01" };
    expect(computeStatus(base, "2027-02-01", override)).toBe("upcoming");

    expect(computeStatus({ dueDate: null, unresolved: true }, TODAY)).toBe("needs_info");
  });

  it("applies done ticks and overrides from statusRecords in the generated list", () => {
    const obligations = generateObligations(mapleAndMain, TODAY, {
      statusRecords: {
        "federal-941:2026-Q4": { status: "done" },
        "federal-1120-s:2026": { overrideDate: "2027-04-15" },
      },
    });
    expect(byId(obligations, "federal-941:2026-Q4")?.status).toBe("done");
    const overridden = byId(obligations, "federal-1120-s:2026");
    expect(overridden?.status).toBe("upcoming");
    expect(overridden?.dueDate).toBe("2027-03-15"); // computed date is kept; override applies to status
  });
});

describe("overdue window (lookbackDays)", () => {
  it("includes deadlines from the last 30 days as overdue", () => {
    const obligations = generateObligations(mapleAndMain, "2026-12-16", {
      lookbackDays: 30,
    });
    const item = byId(obligations, "federal-payroll-deposits:2026-11");
    expect(item?.dueDate).toBe("2026-12-15");
    expect(item?.status).toBe("overdue");
  });

  it("excludes past deadlines when no lookback is requested", () => {
    expect(
      byId(generateObligations(mapleAndMain, "2026-12-16"), "federal-payroll-deposits:2026-11"),
    ).toBeUndefined();
  });

  it("keeps done items as done even inside the overdue window", () => {
    const obligations = generateObligations(mapleAndMain, "2026-12-16", {
      lookbackDays: 30,
      statusRecords: {
        "federal-payroll-deposits:2026-11": { status: "done" },
      },
    });
    expect(byId(obligations, "federal-payroll-deposits:2026-11")?.status).toBe("done");
  });

  it("does not include deadlines older than the lookback window", () => {
    const obligations = generateObligations(mapleAndMain, "2027-02-16", {
      lookbackDays: 30,
    });
    // Due 2027-02-01 → 15 days back, included.
    expect(byId(obligations, "federal-940:2026")?.status).toBe("overdue");
    // Due 2027-01-15 → 32 days back, excluded.
    expect(byId(obligations, "federal-1040-es:2026-Q4")).toBeUndefined();
  });
});
