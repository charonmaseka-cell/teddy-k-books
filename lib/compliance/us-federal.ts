/**
 * US federal rules pack (`us-federal`).
 * Sources checked 2026-12-15 (see docs/RULE_NOTES.md).
 */

import { adjustFederalDate, isFederalHoliday } from "./holidays";
import type {
  ComplianceProfile,
  Occurrence,
  Rule,
  RulesPack,
} from "./types";

export const LAST_CHECKED = "2026-12-15";

const SOURCES = {
  estimatedTax: "https://www.irs.gov/forms-pubs/about-form-1040-es",
  corporateEstimatedTax: "https://www.irs.gov/forms-pubs/about-form-1120-w",
  form1065: "https://www.irs.gov/forms-pubs/about-form-1065",
  form1120S: "https://www.irs.gov/forms-pubs/about-form-1120-s",
  scheduleC: "https://www.irs.gov/forms-pubs/about-schedule-c-form-1040",
  form1120: "https://www.irs.gov/forms-pubs/about-form-1120",
  form941: "https://www.irs.gov/forms-pubs/about-form-941",
  form944: "https://www.irs.gov/forms-pubs/about-form-944",
  form940: "https://www.irs.gov/forms-pubs/about-form-940",
  payrollDeposits: "https://www.irs.gov/publications/p15",
  formW2: "https://www.irs.gov/forms-pubs/about-form-w-2",
  form1099Nec: "https://www.irs.gov/forms-pubs/about-form-1099-nec",
  boi: "https://www.fincen.gov/boi",
} as const;

const PAYROLL_PROVIDER_NOTE = "Usually handled by your payroll provider: confirm";

/** Payroll items are partial coverage; these are the gaps the calendar must list. */
export const PAYROLL_COVERAGE_GAPS: readonly string[] = [
  "Semiweekly payroll tax deposit dates",
  "The next-day deposit rule (applicable taxes of $100,000 or more accumulated on any day)",
  "Quarterly FUTA deposits (required when FUTA liability is over $500)",
  "State payroll and unemployment filings",
];

export const PAYROLL_PARTIAL_COVERAGE_LABEL = "Payroll: partial coverage";

/**
 * BOI note (BRIEF 6.6): not an obligation — US-created companies are exempt
 * under FinCEN's final rule effective August 14, 2026. Show once.
 */
export const BOI_NOTE = {
  key: "boi-exemption",
  title: "Beneficial ownership information (BOI) reporting",
  message: "You don't need to file this anymore.",
  explanation:
    "US-created companies are exempt from FinCEN beneficial ownership (BOI) reporting under FinCEN's final rule effective August 14, 2026. This is a note, not a task.",
  sourceUrl: SOURCES.boi,
  lastChecked: LAST_CHECKED,
} as const;

export const BOI_NOTE_LAST_CHECKED = "2026-12-15";

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

function isEmployer(profile: ComplianceProfile): boolean {
  return profile.has_employees === true;
}

function payrollTags(profile: ComplianceProfile): string[] {
  return profile.uses_payroll_provider === true ? ["payroll", "payroll-provider"] : ["payroll"];
}

function payrollNotes(profile: ComplianceProfile): string[] {
  return profile.uses_payroll_provider === true ? [PAYROLL_PROVIDER_NOTE] : [];
}

function personalEstimatedApplies(profile: ComplianceProfile): boolean {
  return (
    profile.tax_treatment !== "c_corp" &&
    (profile.owner_estimated_tax === "yes" || profile.owner_estimated_tax === "not_sure")
  );
}

// ---------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------

const personalEstimatedTax: Rule = {
  key: "federal-1040-es",
  title: "Form 1040-ES — personal estimated tax",
  jurisdiction: "us-federal",
  coverage: "complete",
  sourceUrl: SOURCES.estimatedTax,
  lastChecked: LAST_CHECKED,
  explanation:
    "Quarterly estimated tax payments you (the owner) make toward your personal return. Payments are due in April, June and September of the tax year, and in January of the following year. This is a reminder to pay, not a calculation of what you owe.",
  appliesWhen: personalEstimatedApplies,
  dueDates(year) {
    return [
      { period: `${year}-Q1`, date: `${year}-04-15` },
      { period: `${year}-Q2`, date: `${year}-06-15` },
      { period: `${year}-Q3`, date: `${year}-09-15` },
      { period: `${year}-Q4`, date: `${year + 1}-01-15` },
    ];
  },
  baseTags(profile) {
    return profile.owner_estimated_tax === "not_sure" ? ["confirm-with-cpa"] : [];
  },
  baseNotes(profile) {
    return profile.owner_estimated_tax === "not_sure"
      ? [
          "You weren't sure whether you make estimated payments — confirm with your CPA.",
          "Showing these reminders is not a determination of tax liability.",
        ]
      : [];
  },
};

const corporateEstimatedTax: Rule = {
  key: "federal-1120-w",
  title: "Corporate estimated tax (Form 1120-W)",
  jurisdiction: "us-federal",
  coverage: "complete",
  sourceUrl: SOURCES.corporateEstimatedTax,
  lastChecked: LAST_CHECKED,
  explanation:
    "A C corporation generally pays its estimated tax in four installments. Payments are due in April, June, September and December of the tax year.",
  appliesWhen: (profile) => profile.tax_treatment === "c_corp",
  dueDates(year) {
    return [
      { period: `${year}-Q1`, date: `${year}-04-15` },
      { period: `${year}-Q2`, date: `${year}-06-15` },
      { period: `${year}-Q3`, date: `${year}-09-15` },
      { period: `${year}-Q4`, date: `${year}-12-15` },
    ];
  },
};

const form1065: Rule = {
  key: "federal-1065",
  title: "Form 1065 + K-1s — partnership return",
  jurisdiction: "us-federal",
  coverage: "complete",
  sourceUrl: SOURCES.form1065,
  lastChecked: LAST_CHECKED,
  explanation:
    "A partnership files Form 1065 and gives each partner a Schedule K-1. The return is due March 15 of the year after the tax year. A partner who needs more time files Form 7004 for an extension to file — the extension does not extend the time to pay.",
  appliesWhen: (profile) => profile.tax_treatment === "partnership",
  dueDates(year) {
    return [{ period: `${year}`, date: `${year + 1}-03-15` }];
  },
  baseNotes: () => [
    "Extension: file Form 7004 by this date for an extension to file (not to pay).",
  ],
};

const form1120S: Rule = {
  key: "federal-1120-s",
  title: "Form 1120-S + K-1s — S corporation return",
  jurisdiction: "us-federal",
  coverage: "complete",
  sourceUrl: SOURCES.form1120S,
  lastChecked: LAST_CHECKED,
  explanation:
    "An S corporation files Form 1120-S and gives each shareholder a Schedule K-1. The return is due March 15 of the year after the tax year. An extension to file is requested on Form 7004 — it does not extend the time to pay.",
  appliesWhen: (profile) => profile.tax_treatment === "s_corp",
  dueDates(year) {
    return [{ period: `${year}`, date: `${year + 1}-03-15` }];
  },
  baseNotes: () => [
    "Extension: file Form 7004 by this date for an extension to file (not to pay).",
  ],
};

const form1040ScheduleC: Rule = {
  key: "federal-1040-schedule-c",
  title: "Form 1040 with Schedule C",
  jurisdiction: "us-federal",
  coverage: "complete",
  sourceUrl: SOURCES.scheduleC,
  lastChecked: LAST_CHECKED,
  explanation:
    "A sole proprietor (or a single-member LLC treated as disregarded) reports business profit on Schedule C with their personal Form 1040. The return is due April 15 of the year after the tax year. An extension to file is requested on Form 4868 — it does not extend the time to pay.",
  appliesWhen: (profile) => profile.tax_treatment === "schedule_c",
  dueDates(year) {
    return [{ period: `${year}`, date: `${year + 1}-04-15` }];
  },
  baseNotes: () => [
    "Extension: file Form 4868 by this date for an extension to file (not to pay).",
  ],
};

const form1120: Rule = {
  key: "federal-1120",
  title: "Form 1120 — C corporation return",
  jurisdiction: "us-federal",
  coverage: "complete",
  sourceUrl: SOURCES.form1120,
  lastChecked: LAST_CHECKED,
  explanation:
    "A C corporation files Form 1120 each year. The return is due April 15 of the year after the tax year. An extension to file is requested on Form 7004 — it does not extend the time to pay.",
  appliesWhen: (profile) => profile.tax_treatment === "c_corp",
  dueDates(year) {
    return [{ period: `${year}`, date: `${year + 1}-04-15` }];
  },
  baseNotes: () => [
    "Extension: file Form 7004 by this date for an extension to file (not to pay).",
  ],
};

const form941: Rule = {
  key: "federal-941",
  title: "Form 941 — employer's quarterly federal tax return",
  jurisdiction: "us-federal",
  coverage: "partial",
  sourceUrl: SOURCES.form941,
  lastChecked: LAST_CHECKED,
  explanation:
    "An employer that files Form 941 reports withheld income tax and Social Security and Medicare taxes every quarter. The return is due on the last day of the month after each quarter ends. Payroll coverage is partial: see the payroll gaps listed on the calendar.",
  appliesWhen: (profile) =>
    isEmployer(profile) && profile.payroll_filing === "941_quarterly",
  dueDates(year) {
    return [
      { period: `${year}-Q1`, date: `${year}-04-30` },
      { period: `${year}-Q2`, date: `${year}-07-31` },
      { period: `${year}-Q3`, date: `${year}-10-31` },
      { period: `${year}-Q4`, date: `${year + 1}-01-31` },
    ];
  },
  baseTags: payrollTags,
  baseNotes: payrollNotes,
};

const form944: Rule = {
  key: "federal-944",
  title: "Form 944 — employer's annual federal tax return",
  jurisdiction: "us-federal",
  coverage: "partial",
  sourceUrl: SOURCES.form944,
  lastChecked: LAST_CHECKED,
  explanation:
    "An employer that files Form 944 reports employment taxes once a year instead of quarterly. The return is due January 31 of the following year. Payroll coverage is partial: see the payroll gaps listed on the calendar.",
  appliesWhen: (profile) =>
    isEmployer(profile) && profile.payroll_filing === "944_annual",
  dueDates(year) {
    return [{ period: `${year}`, date: `${year + 1}-01-31` }];
  },
  baseTags: payrollTags,
  baseNotes: payrollNotes,
};

const form940: Rule = {
  key: "federal-940",
  title: "Form 940 — FUTA annual return",
  jurisdiction: "us-federal",
  coverage: "partial",
  sourceUrl: SOURCES.form940,
  lastChecked: LAST_CHECKED,
  explanation:
    "Form 940 reports federal unemployment (FUTA) tax for the year. It is due January 31 of the following year. Payroll coverage is partial: quarterly FUTA deposits (when liability is over $500) are not tracked.",
  appliesWhen: isEmployer,
  dueDates(year) {
    return [{ period: `${year}`, date: `${year + 1}-01-31` }];
  },
  baseTags: payrollTags,
  baseNotes: payrollNotes,
};

const payrollDeposits: Rule = {
  key: "federal-payroll-deposits",
  title: "Payroll tax deposits (monthly depositor)",
  jurisdiction: "us-federal",
  coverage: "partial",
  sourceUrl: SOURCES.payrollDeposits,
  lastChecked: LAST_CHECKED,
  explanation:
    "A monthly depositor deposits employment taxes by the 15th of the following month. Your deposit schedule comes from your answers — confirm it with the IRS rules or your payroll provider. Semiweekly dates and the next-day rule are not tracked: see the payroll gaps.",
  appliesWhen: (profile) =>
    isEmployer(profile) &&
    (profile.deposit_schedule === "monthly" || profile.deposit_schedule == null),
  dueDates(year, profile) {
    if (profile?.deposit_schedule !== "monthly") return [];
    const occurrences: Occurrence[] = [];
    for (let month = 1; month <= 12; month++) {
      const period = `${year}-${String(month).padStart(2, "0")}`;
      const dueMonth = month === 12 ? 1 : month + 1;
      const dueYear = month === 12 ? year + 1 : year;
      occurrences.push({
        period,
        date: `${dueYear}-${String(dueMonth).padStart(2, "0")}-15`,
      });
    }
    return occurrences;
  },
  unresolved(profile) {
    if (isEmployer(profile) && !profile.deposit_schedule) {
      return {
        period: "schedule-unknown",
        title: "Confirm your payroll deposit schedule",
        resolution:
          "Tell us whether you are a monthly or semiweekly depositor, or confirm with the IRS or your payroll provider.",
      };
    }
    return null;
  },
  baseTags: payrollTags,
  baseNotes(profile) {
    const notes = payrollNotes(profile);
    if (profile.deposit_schedule === "semiweekly") {
      notes.push("Semiweekly deposit dates are not tracked: see the payroll gaps.");
    }
    return notes;
  },
};

const formW2: Rule = {
  key: "federal-w-2",
  title: "W-2s to employees and the SSA",
  jurisdiction: "us-federal",
  coverage: "partial",
  sourceUrl: SOURCES.formW2,
  lastChecked: LAST_CHECKED,
  explanation:
    "An employer sends each employee a Form W-2 and files copies with the Social Security Administration. It is due January 31 of the following year. Preparing W-2s is usually done by payroll software; Teddy K Books reminds you, it does not generate the forms.",
  appliesWhen: isEmployer,
  dueDates(year) {
    return [{ period: `${year}`, date: `${year + 1}-01-31` }];
  },
  baseTags: payrollTags,
  baseNotes: payrollNotes,
};

const form1099Nec: Rule = {
  key: "federal-1099-nec",
  title: "1099-NEC to contractors and the IRS",
  jurisdiction: "us-federal",
  coverage: "complete",
  sourceUrl: SOURCES.form1099Nec,
  lastChecked: LAST_CHECKED,
  explanation:
    "A business that pays independent contractors sends each one a Form 1099-NEC and files copies with the IRS. It is due January 31 of the following year. Teddy K Books reminds you; it does not generate the forms.",
  appliesWhen: (profile) => profile.pays_contractors === true,
  dueDates(year) {
    return [{ period: `${year}`, date: `${year + 1}-01-31` }];
  },
};

export const FEDERAL_RULES: readonly Rule[] = [
  personalEstimatedTax,
  corporateEstimatedTax,
  form1065,
  form1120S,
  form1040ScheduleC,
  form1120,
  form941,
  form944,
  form940,
  payrollDeposits,
  formW2,
  form1099Nec,
];

export const usFederalPack: RulesPack = {
  id: "us-federal",
  name: "US federal",
  adjust: adjustFederalDate,
  isHoliday: isFederalHoliday,
  businessDaySourceUrl: "https://www.irs.gov/publications/p509",
  businessDayLastChecked: LAST_CHECKED,
  rules: [...FEDERAL_RULES],
};

/** Calendar banner shown to employers (BRIEF 6.4). */
export function getPayrollNotice(profile: ComplianceProfile): {
  label: string;
  gaps: readonly string[];
  providerNote: string | null;
} | null {
  if (!isEmployer(profile)) return null;
  return {
    label: PAYROLL_PARTIAL_COVERAGE_LABEL,
    gaps: PAYROLL_COVERAGE_GAPS,
    providerNote:
      profile.uses_payroll_provider === true ? PAYROLL_PROVIDER_NOTE : null,
  };
}

/** BOI note, shown once to US-created companies (BRIEF 6.6). Not an obligation. */
export function getNotices(profile?: ComplianceProfile): Array<typeof BOI_NOTE> {
  // US-created companies are exempt regardless of structure; the profile
  // parameter is accepted so callers can pass it uniformly.
  void profile;
  return [BOI_NOTE];
}
