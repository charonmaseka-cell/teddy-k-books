import { describe, expect, it } from "vitest";
import { US_STATE_CODES } from "./states";
import {
  defaultEstimatedTaxAnswer,
  isTexasRelevant,
  isValidCombination,
  isValidIsoDate,
  showsEstimatedTaxQuestion,
  showsTexasFranchiseQuestions,
  taxTreatmentsFor,
  texasTaxableEntityStatus,
  validateBusinessProfile,
  type RawProfile,
} from "./profile";

const llcSCorp: RawProfile = {
  name: "Maple & Main Bakery LLC",
  formation_state: "TX",
  operating_state: "TX",
  legal_structure: "llc",
  tax_treatment: "s_corp",
  owner_estimated_tax: "yes",
  has_employees: "yes",
  uses_payroll_provider: "no",
  payroll_filing: "941_quarterly",
  deposit_schedule: "monthly",
  pays_contractors: "yes",
  collects_sales_tax: "yes",
  sales_tax_frequency: "monthly",
  tx_revenue_above_threshold: "no",
  tx_franchise_tax_start_date: "2024-03-01",
};

const solePropTx: RawProfile = {
  ...llcSCorp,
  name: "Jordan's Yard Care",
  legal_structure: "sole_proprietorship",
  tax_treatment: "schedule_c",
  has_employees: "no",
  uses_payroll_provider: "",
  payroll_filing: "",
  deposit_schedule: "",
  pays_contractors: "no",
  collects_sales_tax: "no",
  sales_tax_frequency: "",
  tx_revenue_above_threshold: "",
  tx_franchise_tax_start_date: "",
};

const gpTx: RawProfile = {
  ...solePropTx,
  name: "Two Friends Studio",
  legal_structure: "general_partnership",
  tax_treatment: "partnership",
  owner_estimated_tax: "yes",
  gp_owned_by_natural_persons: "yes",
};

describe("legal structure and tax treatment combinations", () => {
  it("lets an LLC be taxed as an S corp", () => {
    expect(isValidCombination("llc", "s_corp")).toBe(true);
    expect(taxTreatmentsFor("llc")).toHaveLength(4);
  });

  it("only allows Schedule C for a sole proprietorship", () => {
    expect(taxTreatmentsFor("sole_proprietorship")).toEqual(["schedule_c"]);
  });

  it("only allows S corp or C corp for a corporation", () => {
    expect(taxTreatmentsFor("corporation")).toEqual(["s_corp", "c_corp"]);
  });

  it("only allows partnership treatment for partnerships", () => {
    expect(taxTreatmentsFor("general_partnership")).toEqual(["partnership"]);
    expect(taxTreatmentsFor("limited_partnership")).toEqual(["partnership"]);
  });
});

describe("personal estimated tax question", () => {
  it("is hidden for C corporations", () => {
    expect(showsEstimatedTaxQuestion("c_corp")).toBe(false);
    expect(defaultEstimatedTaxAnswer("c_corp")).toBeNull();
  });

  it("defaults to Yes for Schedule C", () => {
    expect(defaultEstimatedTaxAnswer("schedule_c")).toBe("yes");
  });

  it("has no default for partnership or S corp", () => {
    expect(defaultEstimatedTaxAnswer("partnership")).toBeNull();
    expect(defaultEstimatedTaxAnswer("s_corp")).toBeNull();
  });
});

describe("Texas franchise-tax taxable-entity status (RULE_NOTES §1)", () => {
  it("treats an ordinary sole proprietorship as not taxable", () => {
    expect(texasTaxableEntityStatus("sole_proprietorship", null)).toBe("not_taxable");
    expect(showsTexasFranchiseQuestions("sole_proprietorship", null)).toBe(false);
  });

  it("treats an LLC, corporation and limited partnership as taxable", () => {
    expect(texasTaxableEntityStatus("llc", null)).toBe("taxable");
    expect(texasTaxableEntityStatus("corporation", null)).toBe("taxable");
    expect(texasTaxableEntityStatus("limited_partnership", null)).toBe("taxable");
  });

  it("excludes a general partnership owned entirely by natural persons", () => {
    expect(texasTaxableEntityStatus("general_partnership", true)).toBe("not_taxable");
    expect(texasTaxableEntityStatus("general_partnership", false)).toBe("taxable");
    expect(texasTaxableEntityStatus("general_partnership", null)).toBe("unknown");
  });

  it("treats Texas as relevant if formed or operating there", () => {
    expect(isTexasRelevant("TX", "OK")).toBe(true);
    expect(isTexasRelevant("DE", "TX")).toBe(true);
    expect(isTexasRelevant("DE", "NY")).toBe(false);
  });
});

describe("validateBusinessProfile", () => {
  it("accepts a complete LLC taxed as an S corp in Texas", () => {
    const result = validateBusinessProfile(llcSCorp, US_STATE_CODES);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.profile.formation_state).toBe("TX");
      expect(result.profile.operating_state).toBe("TX");
      expect(result.profile.legal_structure).toBe("llc");
      expect(result.profile.tax_treatment).toBe("s_corp");
      expect(result.profile.tx_revenue_above_threshold).toBe(false);
      expect(result.profile.tx_franchise_tax_start_date).toBe("2024-03-01");
      expect(result.profile.tx_franchise_tax_start_unknown).toBe(false);
    }
  });

  it("keeps formation state and operating state separate", () => {
    const result = validateBusinessProfile(
      { ...llcSCorp, formation_state: "DE", operating_state: "TX" },
      US_STATE_CODES,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.profile.formation_state).toBe("DE");
      expect(result.profile.operating_state).toBe("TX");
    }
  });

  it("requires both states", () => {
    const result = validateBusinessProfile(
      { ...llcSCorp, formation_state: "", operating_state: "XX" },
      US_STATE_CODES,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.formation_state).toBeTruthy();
      expect(result.errors.operating_state).toBeTruthy();
    }
  });

  it("rejects a tax treatment that is invalid for the structure", () => {
    const result = validateBusinessProfile(
      { ...llcSCorp, legal_structure: "sole_proprietorship", tax_treatment: "s_corp" },
      US_STATE_CODES,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.tax_treatment).toBeTruthy();
  });

  it("ignores the estimated tax answer for a C corporation", () => {
    const result = validateBusinessProfile(
      { ...llcSCorp, tax_treatment: "c_corp", owner_estimated_tax: "yes" },
      US_STATE_CODES,
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.profile.owner_estimated_tax).toBeNull();
  });

  it("requires an estimated tax answer for S corps", () => {
    const result = validateBusinessProfile(
      { ...llcSCorp, owner_estimated_tax: "" },
      US_STATE_CODES,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.owner_estimated_tax).toBeTruthy();
  });

  it("drops employee details when there are no employees", () => {
    const result = validateBusinessProfile(
      { ...llcSCorp, has_employees: "no", payroll_filing: "941_quarterly" },
      US_STATE_CODES,
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.profile.uses_payroll_provider).toBeNull();
      expect(result.profile.payroll_filing).toBeNull();
      expect(result.profile.deposit_schedule).toBeNull();
    }
  });

  it("requires payroll answers when there are employees", () => {
    const result = validateBusinessProfile(
      { ...llcSCorp, uses_payroll_provider: "", payroll_filing: "", deposit_schedule: "" },
      US_STATE_CODES,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.uses_payroll_provider).toBeTruthy();
      expect(result.errors.payroll_filing).toBeTruthy();
      expect(result.errors.deposit_schedule).toBeTruthy();
    }
  });

  it("rejects an unknown state and an empty name", () => {
    const result = validateBusinessProfile(
      { ...llcSCorp, name: "  ", formation_state: "XX", operating_state: "XX" },
      US_STATE_CODES,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.name).toBeTruthy();
      expect(result.errors.formation_state).toBeTruthy();
      expect(result.errors.operating_state).toBeTruthy();
    }
  });

  describe("Texas questions", () => {
    it("requires the threshold answer and a start date (or unknown) for a Texas LLC", () => {
      const missing = validateBusinessProfile(
        {
          ...llcSCorp,
          tx_revenue_above_threshold: "",
          tx_franchise_tax_start_date: "",
        },
        US_STATE_CODES,
      );
      expect(missing.ok).toBe(false);
      if (!missing.ok) {
        expect(missing.errors.tx_revenue_above_threshold).toBeTruthy();
        expect(missing.errors.tx_franchise_tax_start_date).toBeTruthy();
      }
    });

    it("accepts an unknown franchise-tax start date", () => {
      const result = validateBusinessProfile(
        {
          ...llcSCorp,
          tx_franchise_tax_start_date: "",
          tx_franchise_tax_start_unknown: "yes",
        },
        US_STATE_CODES,
      );
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.profile.tx_franchise_tax_start_date).toBeNull();
        expect(result.profile.tx_franchise_tax_start_unknown).toBe(true);
      }
    });

    it("rejects an impossible date", () => {
      expect(isValidIsoDate("2024-02-30")).toBe(false);
      expect(isValidIsoDate("2024-02-29")).toBe(true);
      const result = validateBusinessProfile(
        { ...llcSCorp, tx_franchise_tax_start_date: "2024-13-01" },
        US_STATE_CODES,
      );
      expect(result.ok).toBe(false);
    });

    it("asks nothing Texas-specific when the business is not in Texas", () => {
      const result = validateBusinessProfile(
        {
          ...llcSCorp,
          formation_state: "DE",
          operating_state: "NY",
          tx_revenue_above_threshold: "yes",
          tx_franchise_tax_start_date: "2024-03-01",
        },
        US_STATE_CODES,
      );
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.profile.tx_revenue_above_threshold).toBeNull();
        expect(result.profile.tx_franchise_tax_start_date).toBeNull();
        expect(result.profile.tx_franchise_tax_start_unknown).toBe(false);
      }
    });

    it("skips franchise questions for an ordinary sole proprietorship in Texas", () => {
      const result = validateBusinessProfile(solePropTx, US_STATE_CODES);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.profile.tx_revenue_above_threshold).toBeNull();
        expect(result.profile.tx_franchise_tax_start_date).toBeNull();
        expect(result.profile.tx_franchise_tax_start_unknown).toBe(false);
      }
    });

    it("requires the ownership answer for a general partnership", () => {
      const result = validateBusinessProfile(
        { ...gpTx, gp_owned_by_natural_persons: "" },
        US_STATE_CODES,
      );
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors.gp_owned_by_natural_persons).toBeTruthy();
    });

    it("skips franchise questions for a general partnership owned entirely by natural persons", () => {
      const result = validateBusinessProfile(gpTx, US_STATE_CODES);
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.profile.gp_owned_by_natural_persons).toBe(true);
        expect(result.profile.tx_revenue_above_threshold).toBeNull();
        expect(result.profile.tx_franchise_tax_start_date).toBeNull();
      }
    });

    it("asks franchise questions for a general partnership not owned entirely by natural persons", () => {
      const result = validateBusinessProfile(
        {
          ...gpTx,
          gp_owned_by_natural_persons: "no",
          tx_revenue_above_threshold: "no",
          tx_franchise_tax_start_date: "2025-01-10",
        },
        US_STATE_CODES,
      );
      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.profile.gp_owned_by_natural_persons).toBe(false);
        expect(result.profile.tx_revenue_above_threshold).toBe(false);
        expect(result.profile.tx_franchise_tax_start_date).toBe("2025-01-10");
      }
    });

    it("ignores the GP ownership answer for other structures", () => {
      const result = validateBusinessProfile(
        { ...llcSCorp, gp_owned_by_natural_persons: "yes" },
        US_STATE_CODES,
      );
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.profile.gp_owned_by_natural_persons).toBeNull();
    });
  });
});
