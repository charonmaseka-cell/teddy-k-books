/**
 * Pure onboarding rules (BRIEF.md section 4.1, with corrections from
 * docs/RULE_NOTES.md). No database or UI imports — safe to unit test and to
 * reuse in the compliance engine.
 */

export const LEGAL_STRUCTURES = [
  "sole_proprietorship",
  "llc",
  "corporation",
  "general_partnership",
  "limited_partnership",
] as const;
export type LegalStructure = (typeof LEGAL_STRUCTURES)[number];

export const TAX_TREATMENTS = [
  "schedule_c",
  "partnership",
  "s_corp",
  "c_corp",
] as const;
export type TaxTreatment = (typeof TAX_TREATMENTS)[number];

export const ESTIMATED_TAX_ANSWERS = ["yes", "no", "not_sure"] as const;
export type EstimatedTaxAnswer = (typeof ESTIMATED_TAX_ANSWERS)[number];

export const PAYROLL_FILINGS = ["941_quarterly", "944_annual"] as const;
export type PayrollFiling = (typeof PAYROLL_FILINGS)[number];

export const DEPOSIT_SCHEDULES = ["monthly", "semiweekly"] as const;
export type DepositSchedule = (typeof DEPOSIT_SCHEDULES)[number];

export const SALES_TAX_FREQUENCIES = ["monthly", "quarterly", "annual"] as const;
export type SalesTaxFrequency = (typeof SALES_TAX_FREQUENCIES)[number];

export const LEGAL_STRUCTURE_LABELS: Record<LegalStructure, string> = {
  sole_proprietorship: "Sole proprietorship",
  llc: "LLC",
  corporation: "Corporation",
  general_partnership: "General partnership",
  limited_partnership: "Limited partnership",
};

export const TAX_TREATMENT_LABELS: Record<TaxTreatment, string> = {
  schedule_c: "Schedule C (sole proprietor or single-member LLC, disregarded)",
  partnership: "Partnership (Form 1065)",
  s_corp: "S corporation (Form 1120-S)",
  c_corp: "C corporation (Form 1120)",
};

export const ESTIMATED_TAX_LABELS: Record<EstimatedTaxAnswer, string> = {
  yes: "Yes",
  no: "No",
  not_sure: "Not sure",
};

export const PAYROLL_FILING_LABELS: Record<PayrollFiling, string> = {
  "941_quarterly": "Form 941, quarterly",
  "944_annual": "Form 944, annually",
};

export const DEPOSIT_SCHEDULE_LABELS: Record<DepositSchedule, string> = {
  monthly: "Monthly",
  semiweekly: "Semiweekly",
};

export const SALES_TAX_FREQUENCY_LABELS: Record<SalesTaxFrequency, string> = {
  monthly: "Monthly",
  quarterly: "Quarterly",
  annual: "Annual",
};

/** Texas no-tax-due threshold for the 2026 and 2027 reports. */
export const TX_NO_TAX_DUE_THRESHOLD_USD = 2_650_000;

/**
 * Which federal tax treatments are valid for each legal structure.
 * An LLC can be taxed as anything; a corporation only as S or C corp;
 * partnerships file Form 1065; a sole proprietorship is Schedule C.
 */
export const VALID_TAX_TREATMENTS: Record<LegalStructure, readonly TaxTreatment[]> = {
  sole_proprietorship: ["schedule_c"],
  llc: ["schedule_c", "partnership", "s_corp", "c_corp"],
  corporation: ["s_corp", "c_corp"],
  general_partnership: ["partnership"],
  limited_partnership: ["partnership"],
};

export function taxTreatmentsFor(structure: LegalStructure): readonly TaxTreatment[] {
  return VALID_TAX_TREATMENTS[structure];
}

export function isValidCombination(
  structure: LegalStructure,
  treatment: TaxTreatment,
): boolean {
  return VALID_TAX_TREATMENTS[structure].includes(treatment);
}

/** Item 4 is hidden for C corporations (they get corporate estimates instead). */
export function showsEstimatedTaxQuestion(treatment: TaxTreatment): boolean {
  return treatment !== "c_corp";
}

/** Default answer for item 4: Yes for Schedule C, otherwise the owner must choose. */
export function defaultEstimatedTaxAnswer(
  treatment: TaxTreatment,
): EstimatedTaxAnswer | null {
  if (!showsEstimatedTaxQuestion(treatment)) return null;
  return treatment === "schedule_c" ? "yes" : null;
}

/** "Not sure" answers show estimated-tax reminders with a CPA tag. */
export function showsEstimatedTaxReminders(answer: EstimatedTaxAnswer | null): boolean {
  return answer === "yes" || answer === "not_sure";
}

export function needsCpaConfirmation(answer: EstimatedTaxAnswer | null): boolean {
  return answer === "not_sure";
}

// ---------------------------------------------------------------------------
// Texas franchise-tax applicability (docs/RULE_NOTES.md §1 and §3)
// ---------------------------------------------------------------------------

/** The ownership question is asked only for general partnerships. */
export function showsPartnershipOwnershipQuestion(structure: LegalStructure): boolean {
  return structure === "general_partnership";
}

/** Texas questions apply when the business is formed in or does business in Texas. */
export function isTexasRelevant(
  formationState: string | null | undefined,
  operatingState: string | null | undefined,
): boolean {
  return formationState === "TX" || operatingState === "TX";
}

export type TexasTaxableEntityStatus = "taxable" | "not_taxable" | "unknown";

/**
 * Whether the business is a Texas franchise-tax taxable entity.
 * - An ordinary sole proprietorship (not organised as an LLC) is not a
 *   taxable entity, so it gets no franchise report, PIR or OIR.
 * - A general partnership owned entirely by natural persons is excluded
 *   (subject to the Comptroller's conditions); other general partnerships
 *   are taxable entities.
 * - LLCs, corporations and limited partnerships are taxable entities.
 */
export function texasTaxableEntityStatus(
  structure: LegalStructure,
  gpOwnedByNaturalPersons: boolean | null,
): TexasTaxableEntityStatus {
  switch (structure) {
    case "sole_proprietorship":
      return "not_taxable";
    case "general_partnership":
      if (gpOwnedByNaturalPersons === null) return "unknown";
      return gpOwnedByNaturalPersons ? "not_taxable" : "taxable";
    case "llc":
    case "corporation":
    case "limited_partnership":
      return "taxable";
  }
}

/** Threshold and first-report questions are asked only for Texas taxable entities. */
export function showsTexasFranchiseQuestions(
  structure: LegalStructure,
  gpOwnedByNaturalPersons: boolean | null,
): boolean {
  return texasTaxableEntityStatus(structure, gpOwnedByNaturalPersons) === "taxable";
}

// ---------------------------------------------------------------------------
// The profile as stored in public.businesses
// ---------------------------------------------------------------------------

export type BusinessProfile = {
  name: string;
  formation_state: string;
  operating_state: string;
  legal_structure: LegalStructure;
  tax_treatment: TaxTreatment;
  gp_owned_by_natural_persons: boolean | null;
  owner_estimated_tax: EstimatedTaxAnswer | null;
  has_employees: boolean;
  uses_payroll_provider: boolean | null;
  payroll_filing: PayrollFiling | null;
  deposit_schedule: DepositSchedule | null;
  pays_contractors: boolean;
  collects_sales_tax: boolean;
  sales_tax_frequency: SalesTaxFrequency | null;
  tx_revenue_above_threshold: boolean | null;
  tx_franchise_tax_start_date: string | null;
  tx_franchise_tax_start_unknown: boolean;
};

export type RawProfile = Partial<Record<keyof BusinessProfile, string>>;

export type ValidationResult =
  | { ok: true; profile: BusinessProfile }
  | { ok: false; errors: Partial<Record<keyof BusinessProfile, string>> };

function parseYesNo(value: string | undefined): boolean | null {
  if (value === "yes") return true;
  if (value === "no") return false;
  return null;
}

function oneOf<T extends string>(list: readonly T[], value: string | undefined): T | null {
  return value && (list as readonly string[]).includes(value) ? (value as T) : null;
}

/** True for a real calendar date in YYYY-MM-DD form. */
export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

/**
 * Validates raw form values and returns a clean BusinessProfile, or a map of
 * field errors. Questions that are hidden for the chosen answers are stored
 * as null, whatever the form sent.
 */
export function validateBusinessProfile(
  raw: RawProfile,
  validStates: readonly string[],
): ValidationResult {
  const errors: Partial<Record<keyof BusinessProfile, string>> = {};

  const name = (raw.name ?? "").trim();
  if (!name) errors.name = "Enter your business name.";
  else if (name.length > 200) errors.name = "Keep the business name under 200 characters.";

  const formation_state = (raw.formation_state ?? "").trim().toUpperCase();
  if (!validStates.includes(formation_state)) {
    errors.formation_state = "Choose the state where the business was formed.";
  }

  const operating_state = (raw.operating_state ?? "").trim().toUpperCase();
  if (!validStates.includes(operating_state)) {
    errors.operating_state = "Choose the state where the business operates.";
  }

  const legal_structure = oneOf(LEGAL_STRUCTURES, raw.legal_structure);
  if (!legal_structure) errors.legal_structure = "Choose a legal structure.";

  const tax_treatment = oneOf(TAX_TREATMENTS, raw.tax_treatment);
  if (!tax_treatment) {
    errors.tax_treatment = "Choose how the business is taxed federally.";
  } else if (legal_structure && !isValidCombination(legal_structure, tax_treatment)) {
    errors.tax_treatment = "That tax treatment isn't valid for the chosen legal structure.";
  }

  // General partnerships: owned entirely by natural persons? (RULE_NOTES §1)
  let gp_owned_by_natural_persons: boolean | null = null;
  if (legal_structure && showsPartnershipOwnershipQuestion(legal_structure)) {
    gp_owned_by_natural_persons = parseYesNo(raw.gp_owned_by_natural_persons);
    if (gp_owned_by_natural_persons === null) {
      errors.gp_owned_by_natural_persons =
        "Choose whether the partnership is owned entirely by natural persons.";
    }
  }

  // Item 4 — only when the question applies.
  let owner_estimated_tax: EstimatedTaxAnswer | null = null;
  if (tax_treatment && showsEstimatedTaxQuestion(tax_treatment)) {
    owner_estimated_tax = oneOf(ESTIMATED_TAX_ANSWERS, raw.owner_estimated_tax);
    if (!owner_estimated_tax) {
      errors.owner_estimated_tax = "Answer Yes, No or Not sure.";
    }
  }

  // Item 5 — employees.
  const has_employees = parseYesNo(raw.has_employees);
  if (has_employees === null) errors.has_employees = "Choose whether you have employees.";

  let uses_payroll_provider: boolean | null = null;
  let payroll_filing: PayrollFiling | null = null;
  let deposit_schedule: DepositSchedule | null = null;
  if (has_employees === true) {
    uses_payroll_provider = parseYesNo(raw.uses_payroll_provider);
    if (uses_payroll_provider === null) {
      errors.uses_payroll_provider = "Choose whether you use a payroll provider.";
    }
    payroll_filing = oneOf(PAYROLL_FILINGS, raw.payroll_filing);
    if (!payroll_filing) errors.payroll_filing = "Choose Form 941 or Form 944.";
    deposit_schedule = oneOf(DEPOSIT_SCHEDULES, raw.deposit_schedule);
    if (!deposit_schedule) errors.deposit_schedule = "Choose your deposit schedule.";
  }

  // Item 6 — contractors.
  const pays_contractors = parseYesNo(raw.pays_contractors);
  if (pays_contractors === null) {
    errors.pays_contractors = "Choose whether you pay independent contractors.";
  }

  // Item 7 — sales tax.
  const collects_sales_tax = parseYesNo(raw.collects_sales_tax);
  if (collects_sales_tax === null) {
    errors.collects_sales_tax = "Choose whether you collect sales tax.";
  }

  let sales_tax_frequency: SalesTaxFrequency | null = null;
  if (collects_sales_tax === true) {
    sales_tax_frequency = oneOf(SALES_TAX_FREQUENCIES, raw.sales_tax_frequency);
    if (!sales_tax_frequency) errors.sales_tax_frequency = "Choose how often you file sales tax.";
  }

  // Item 8 — Texas franchise tax, only for Texas taxable entities.
  let tx_revenue_above_threshold: boolean | null = null;
  let tx_franchise_tax_start_date: string | null = null;
  let tx_franchise_tax_start_unknown = false;

  const texasRelevant = isTexasRelevant(formation_state, operating_state);
  if (
    texasRelevant &&
    legal_structure &&
    showsTexasFranchiseQuestions(legal_structure, gp_owned_by_natural_persons)
  ) {
    tx_revenue_above_threshold = parseYesNo(raw.tx_revenue_above_threshold);
    if (tx_revenue_above_threshold === null) {
      errors.tx_revenue_above_threshold =
        "Choose whether annualized total revenue is above $2.65M.";
    }

    tx_franchise_tax_start_unknown = raw.tx_franchise_tax_start_unknown === "yes";
    if (!tx_franchise_tax_start_unknown) {
      const date = (raw.tx_franchise_tax_start_date ?? "").trim();
      if (!isValidIsoDate(date)) {
        errors.tx_franchise_tax_start_date =
          "Enter the date the business first became subject to Texas franchise tax, or choose “I don't know”.";
      } else {
        tx_franchise_tax_start_date = date;
      }
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  return {
    ok: true,
    profile: {
      name,
      formation_state,
      operating_state,
      legal_structure: legal_structure!,
      tax_treatment: tax_treatment!,
      gp_owned_by_natural_persons,
      owner_estimated_tax,
      has_employees: has_employees!,
      uses_payroll_provider,
      payroll_filing,
      deposit_schedule,
      pays_contractors: pays_contractors!,
      collects_sales_tax: collects_sales_tax!,
      sales_tax_frequency,
      tx_revenue_above_threshold,
      tx_franchise_tax_start_date,
      tx_franchise_tax_start_unknown,
    },
  };
}
