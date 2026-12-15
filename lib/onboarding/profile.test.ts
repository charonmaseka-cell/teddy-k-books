import { describe, expect, it } from "vitest";
import { US_STATE_CODES } from "./states";
import {
  defaultEstimatedTaxAnswer,
  isValidCombination,
  showsEstimatedTaxQuestion,
  taxTreatmentsFor,
  validateBusinessProfile,
  type RawProfile,
} from "./profile";

const llcSCorp: RawProfile = {
  name: "Maple & Main Bakery LLC",
  state: "TX",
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

describe("validateBusinessProfile", () => {
  it("accepts a complete LLC taxed as an S corp in Texas", () => {
    const result = validateBusinessProfile(llcSCorp, US_STATE_CODES);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.profile.legal_structure).toBe("llc");
      expect(result.profile.tax_treatment).toBe("s_corp");
      expect(result.profile.tx_revenue_above_threshold).toBe(false);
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

  it("asks the Texas threshold question only in Texas", () => {
    const texasMissing = validateBusinessProfile(
      { ...llcSCorp, tx_revenue_above_threshold: "" },
      US_STATE_CODES,
    );
    expect(texasMissing.ok).toBe(false);

    const california = validateBusinessProfile(
      { ...llcSCorp, state: "CA", tx_revenue_above_threshold: "yes" },
      US_STATE_CODES,
    );
    expect(california.ok).toBe(true);
    if (california.ok) expect(california.profile.tx_revenue_above_threshold).toBeNull();
  });

  it("rejects an unknown state and an empty name", () => {
    const result = validateBusinessProfile(
      { ...llcSCorp, name: "  ", state: "XX" },
      US_STATE_CODES,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.name).toBeTruthy();
      expect(result.errors.state).toBeTruthy();
    }
  });
});
