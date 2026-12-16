/**
 * Texas rules pack (`us-tx`).
 *
 * Follows docs/RULE_NOTES.md first:
 *  §1 — determine franchise-tax taxable-entity status before applying the
 *       revenue threshold or choosing PIR vs OIR. An ordinary sole
 *       proprietorship (not an LLC) is not a taxable entity; a general
 *       partnership owned entirely by natural persons is excluded; an LLC is
 *       a taxable entity even when taxed under Schedule C.
 *  §3 — the first annual report is due May 15 of the year after the business
 *       first became subject to Texas franchise tax; formation year alone
 *       does not suppress the deadline. Unknown start date → confirmation task.
 *
 * Sources checked 2026-12-15.
 */

import { yearOf } from "./dates";
import { adjustTexasDate, isTexasHoliday } from "./holidays";
import type {
  ComplianceProfile,
  Occurrence,
  Rule,
  RuleDecision,
  RulesPack,
  UnresolvedTask,
} from "./types";

export const LAST_CHECKED = "2026-12-15";

export const TEXAS_DUE_DATES_SOURCE =
  "https://comptroller.texas.gov/taxes/file-pay/due-dates.php";

const SOURCES = {
  franchise: "https://comptroller.texas.gov/taxes/franchise/",
  franchiseTaxableEntities:
    "https://comptroller.texas.gov/taxes/franchise/faq/taxable-entities.php",
  franchiseReportsAndPayments:
    "https://comptroller.texas.gov/taxes/franchise/faq/reports-payments.php",
  salesTax: "https://comptroller.texas.gov/taxes/sales/",
  dueDates: TEXAS_DUE_DATES_SOURCE,
} as const;

/** Texas questions apply when the business is formed in or operates in Texas. */
export function isTexasRelevant(profile: ComplianceProfile): boolean {
  return profile.formation_state === "TX" || profile.operating_state === "TX";
}

/**
 * Texas franchise-tax taxable-entity status (RULE_NOTES §1).
 * - Ordinary sole proprietorship (not an LLC): not a taxable entity.
 * - General partnership: excluded only when owned entirely by natural persons.
 * - LLC (including single-member LLC under Schedule C), corporation and
 *   limited partnership: taxable entities.
 */
export function isTexasFranchiseTaxableEntity(profile: ComplianceProfile): boolean {
  switch (profile.legal_structure) {
    case "sole_proprietorship":
      return false;
    case "general_partnership":
      return profile.gp_owned_by_natural_persons === false;
    case "llc":
    case "corporation":
    case "limited_partnership":
      return true;
  }
}

function isBelowThresholdWithPirStructure(profile: ComplianceProfile): boolean {
  return (
    profile.legal_structure === "llc" ||
    profile.legal_structure === "corporation" ||
    profile.legal_structure === "limited_partnership"
  );
}

const FIRST_REPORT_NOTE =
  "First annual report: due May 15 of the year after the business first became subject to Texas franchise tax.";

/** Applies the first-report timing rules (RULE_NOTES §3) to a May 15 report year. */
function franchiseDecision(
  profile: ComplianceProfile,
  year: number,
): RuleDecision {
  const startDate = profile.tx_franchise_tax_start_date;
  if (profile.tx_franchise_tax_start_unknown || !startDate) {
    return { include: false };
  }
  const startYear = yearOf(startDate);
  if (year < startYear + 1) return { include: false };
  if (year === startYear + 1) {
    return { include: true, tags: ["first-report"], notes: [FIRST_REPORT_NOTE] };
  }
  return { include: true };
}

function franchiseUnresolved(profile: ComplianceProfile): UnresolvedTask | null {
  const startDate = profile.tx_franchise_tax_start_date;
  if (profile.tx_franchise_tax_start_unknown || !startDate) {
    return {
      period: "start-date-unknown",
      title: "Confirm when the business first became subject to Texas franchise tax",
      resolution:
        "Tell us the date the business first became subject to Texas franchise tax, or check the Comptroller's reports and payments guidance.",
    };
  }
  return null;
}

const franchiseReport: Rule = {
  key: "tx-franchise-report",
  title: "Texas franchise tax report (EZ or Long Form) + PIR or OIR",
  jurisdiction: "us-tx",
  coverage: "complete",
  sourceUrl: SOURCES.franchise,
  lastChecked: LAST_CHECKED,
  explanation:
    "A Texas franchise-tax taxable entity with annualized total revenue above the no-tax-due threshold files a franchise tax report (EZ or Long Form) and a Public or Ownership Information Report. The annual report is due May 15, moved to the next business day if that falls on a weekend or federal legal holiday. A newly taxable entity's first report is due May 15 of the year after it first became subject to the tax.",
  appliesWhen: (profile) =>
    isTexasRelevant(profile) &&
    isTexasFranchiseTaxableEntity(profile) &&
    profile.tx_revenue_above_threshold === true,
  dueDates(year) {
    return [{ period: `${year}`, date: `${year}-05-15` }];
  },
  decision: (profile, year) => franchiseDecision(profile, year),
  unresolved: franchiseUnresolved,
  baseNotes: () => [
    "Check with the Texas Comptroller or your CPA: EZ versus Long Form depends on your revenue and deductions.",
  ],
};

const publicInformationReport: Rule = {
  key: "tx-pir",
  title: "Texas Public Information Report (PIR)",
  jurisdiction: "us-tx",
  coverage: "complete",
  sourceUrl: SOURCES.franchise,
  lastChecked: LAST_CHECKED,
  explanation:
    "A corporation, LLC or limited partnership at or below the Texas no-tax-due threshold does not owe franchise tax but still files the Public Information Report with the Comptroller. It is due May 15, moved to the next business day if that falls on a weekend or federal legal holiday. A newly taxable entity's first report is due May 15 of the year after it first became subject to the tax.",
  appliesWhen: (profile) =>
    isTexasRelevant(profile) &&
    isTexasFranchiseTaxableEntity(profile) &&
    profile.tx_revenue_above_threshold === false &&
    isBelowThresholdWithPirStructure(profile),
  dueDates(year) {
    return [{ period: `${year}`, date: `${year}-05-15` }];
  },
  decision: (profile, year) => franchiseDecision(profile, year),
  unresolved: franchiseUnresolved,
};

const ownershipInformationReport: Rule = {
  key: "tx-oir",
  title: "Texas Ownership Information Report (OIR)",
  jurisdiction: "us-tx",
  coverage: "complete",
  sourceUrl: SOURCES.franchise,
  lastChecked: LAST_CHECKED,
  explanation:
    "A Texas franchise-tax taxable entity that is not a corporation, LLC or limited partnership (for example, a general partnership not owned entirely by natural persons) files an Ownership Information Report instead of a PIR. It is due May 15, moved to the next business day if that falls on a weekend or federal legal holiday. A newly taxable entity's first report is due May 15 of the year after it first became subject to the tax.",
  appliesWhen: (profile) =>
    isTexasRelevant(profile) &&
    isTexasFranchiseTaxableEntity(profile) &&
    profile.tx_revenue_above_threshold === false &&
    !isBelowThresholdWithPirStructure(profile),
  dueDates(year) {
    return [{ period: `${year}`, date: `${year}-05-15` }];
  },
  decision: (profile, year) => franchiseDecision(profile, year),
  unresolved: franchiseUnresolved,
};

/**
 * An ordinary sole proprietorship or a natural-persons general partnership is
 * not a taxable entity: nothing to file for franchise tax, PIR or OIR. This
 * rule produces no dates and never applies to a taxable entity — it exists so
 * the pack can state the outcome explicitly.
 */
const notATaxableEntity: Rule = {
  key: "tx-franchise-not-taxable",
  title: "No Texas franchise tax report, PIR or OIR",
  jurisdiction: "us-tx",
  coverage: "complete",
  sourceUrl: SOURCES.franchiseTaxableEntities,
  lastChecked: LAST_CHECKED,
  explanation:
    "An ordinary sole proprietorship (not organised with limited liability) is not a Texas franchise-tax taxable entity, and a general partnership owned entirely by natural persons is generally excluded. Neither files a franchise tax report, PIR or OIR. Sales tax filings still apply if the business collects sales tax.",
  appliesWhen: (profile) =>
    isTexasRelevant(profile) && !isTexasFranchiseTaxableEntity(profile),
  dueDates() {
    return [];
  },
};

/** Explicit unresolved task when a taxable entity has not answered the threshold question. */
const franchiseClassification: Rule = {
  key: "tx-franchise-classification",
  title: "Confirm your Texas franchise tax revenue",
  jurisdiction: "us-tx",
  coverage: "complete",
  sourceUrl: SOURCES.franchise,
  lastChecked: LAST_CHECKED,
  explanation:
    "Whether you file a franchise tax report or only an information report depends on whether annualized total revenue is above the no-tax-due threshold. We need that answer before we can set a date.",
  appliesWhen: (profile) =>
    isTexasRelevant(profile) &&
    isTexasFranchiseTaxableEntity(profile) &&
    profile.tx_revenue_above_threshold == null,
  dueDates() {
    return [];
  },
  unresolved() {
    return {
      period: "revenue-threshold-unknown",
      title: "Confirm whether revenue is above the Texas no-tax-due threshold",
      resolution:
        "Tell us whether annualized total revenue is above $2.65 million, or check the Texas Comptroller's guidance.",
    };
  },
};

const salesTaxReturn: Rule = {
  key: "tx-sales-tax",
  title: "Texas sales tax return",
  jurisdiction: "us-tx",
  coverage: "complete",
  sourceUrl: SOURCES.salesTax,
  lastChecked: LAST_CHECKED,
  explanation:
    "A business that collects Texas sales tax files a return for each filing period. The return is due on the 20th of the month after the period ends, moved to the next business day if that falls on a weekend or federal legal holiday. Your filing frequency (monthly, quarterly or annual) comes from your profile.",
  // Sales tax follows where the business OPERATES (not where it was formed).
  appliesWhen: (profile) =>
    profile.operating_state === "TX" && profile.collects_sales_tax === true,
  dueDates(year, profile) {
    const frequency = profile?.sales_tax_frequency;
    if (!frequency) return [];

    if (frequency === "quarterly") {
      return [
        { period: `${year}-Q1`, date: `${year}-04-20` },
        { period: `${year}-Q2`, date: `${year}-07-20` },
        { period: `${year}-Q3`, date: `${year}-10-20` },
        { period: `${year}-Q4`, date: `${year + 1}-01-20` },
      ];
    }

    if (frequency === "annual") {
      return [{ period: `${year}`, date: `${year + 1}-01-20` }];
    }

    const occurrences: Occurrence[] = [];
    for (let month = 1; month <= 12; month++) {
      const period = `${year}-${String(month).padStart(2, "0")}`;
      const dueMonth = month === 12 ? 1 : month + 1;
      const dueYear = month === 12 ? year + 1 : year;
      occurrences.push({
        period,
        date: `${dueYear}-${String(dueMonth).padStart(2, "0")}-20`,
      });
    }
    return occurrences;
  },
  unresolved(profile) {
    if (profile.collects_sales_tax && !profile.sales_tax_frequency) {
      return {
        period: "frequency-unknown",
        title: "Confirm how often you file Texas sales tax",
        resolution:
          "Tell us whether you file monthly, quarterly or annually, or check your Comptroller account.",
      };
    }
    return null;
  },
};

export const TEXAS_RULES: readonly Rule[] = [
  franchiseReport,
  publicInformationReport,
  ownershipInformationReport,
  franchiseClassification,
  notATaxableEntity,
  salesTaxReturn,
];

export const usTexasPack: RulesPack = {
  id: "us-tx",
  name: "Texas",
  adjust: adjustTexasDate,
  isHoliday: isTexasHoliday,
  businessDaySourceUrl: SOURCES.dueDates,
  businessDayLastChecked: LAST_CHECKED,
  rules: [...TEXAS_RULES],
};
