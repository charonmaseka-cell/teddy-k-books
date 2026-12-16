/**
 * Types for the compliance engine (BRIEF.md section 6, docs/RULE_NOTES.md).
 * Pure data shapes — no database or UI imports anywhere in lib/compliance/.
 */

export type LegalStructure =
  | "sole_proprietorship"
  | "llc"
  | "corporation"
  | "general_partnership"
  | "limited_partnership";

export type TaxTreatment = "schedule_c" | "partnership" | "s_corp" | "c_corp";
export type EstimatedTaxAnswer = "yes" | "no" | "not_sure";
export type PayrollFiling = "941_quarterly" | "944_annual";
export type DepositSchedule = "monthly" | "semiweekly";
export type SalesTaxFrequency = "monthly" | "quarterly" | "annual";

/**
 * The subset of the business profile the engine reads.
 * Structurally compatible with BusinessProfile in lib/onboarding/profile.ts
 * and with a row from public.businesses.
 */
export interface ComplianceProfile {
  formation_state?: string | null;
  operating_state?: string | null;
  legal_structure: LegalStructure;
  tax_treatment: TaxTreatment;
  gp_owned_by_natural_persons?: boolean | null;
  owner_estimated_tax?: EstimatedTaxAnswer | null;
  has_employees: boolean;
  uses_payroll_provider?: boolean | null;
  payroll_filing?: PayrollFiling | null;
  deposit_schedule?: DepositSchedule | null;
  pays_contractors: boolean;
  collects_sales_tax: boolean;
  sales_tax_frequency?: SalesTaxFrequency | null;
  tx_revenue_above_threshold?: boolean | null;
  tx_franchise_tax_start_date?: string | null;
  tx_franchise_tax_start_unknown?: boolean | null;
}

export type JurisdictionId = "us-federal" | "us-tx";
export type ObligationJurisdiction = JurisdictionId | "owner-entered";
export type Coverage = "complete" | "partial";

/** One unadjusted (statutory) due date produced by a rule. */
export interface Occurrence {
  /** Stable period identifier within the rule, e.g. "2026-Q4" or "2027". */
  period: string;
  /** ISO date (YYYY-MM-DD) before the pack's business-day rule is applied. */
  date: string;
}

export interface RuleDecision {
  include: boolean;
  tags?: string[];
  notes?: string[];
}

export interface UnresolvedTask {
  period: string;
  title: string;
  resolution: string;
}

/**
 * Every rule carries: key, title, appliesWhen(profile), dueDates(year),
 * sourceUrl, lastChecked (ISO date), explanation, coverage.
 */
export interface Rule {
  key: string;
  title: string;
  jurisdiction: JurisdictionId;
  coverage: Coverage;
  sourceUrl: string;
  lastChecked: string;
  explanation: string;
  appliesWhen(profile: ComplianceProfile): boolean;
  /**
   * Statutory due dates for a tax/report year. The pack adjusts each date
   * with its own business-day rule afterwards.
   */
  dueDates(year: number, profile?: ComplianceProfile): Occurrence[];
  /** Optional profile-specific filtering/tagging of occurrences. */
  decision?(profile: ComplianceProfile, year: number, occurrence: Occurrence): RuleDecision;
  /** Optional explicit task when the profile lacks the facts to set a date. */
  unresolved?(profile: ComplianceProfile): UnresolvedTask | null;
  baseTags?(profile: ComplianceProfile): string[];
  baseNotes?(profile: ComplianceProfile): string[];
}

export interface RulesPack {
  id: JurisdictionId;
  name: string;
  /** This pack's own business-day rule. Never use another pack's. */
  adjust(dateIso: string): string;
  isHoliday(dateIso: string): boolean;
  /** Official source for this pack's business-day rule / holiday calendar. */
  businessDaySourceUrl?: string;
  businessDayLastChecked?: string;
  rules: Rule[];
}

export type ObligationStatus =
  | "upcoming"
  | "due_soon"
  | "overdue"
  | "done"
  | "needs_info";

export interface Obligation {
  /** `${ruleKey}:${period}` — stable across renders. */
  id: string;
  ruleKey: string;
  jurisdiction: ObligationJurisdiction;
  title: string;
  period: string;
  /** Unadjusted statutory date; null for unresolved tasks. */
  statutoryDate: string | null;
  /** Date after the pack's business-day rule; null for unresolved tasks. */
  dueDate: string | null;
  unresolved: boolean;
  /** What the owner needs to tell us / confirm when unresolved. */
  resolution?: string;
  status: ObligationStatus;
  sourceUrl: string | null;
  lastChecked: string | null;
  explanation: string;
  coverage: Coverage;
  tags: string[];
  notes: string[];
}

/** What the owner can change per obligation (public.obligation_status). */
export interface ObligationStatusRecord {
  status?: "upcoming" | "done";
  doneAt?: string | null;
  overrideDate?: string | null;
}

/** A date the owner typed in for a state that has no rules pack. */
export interface OwnerEnteredEntry {
  key: string;
  title: string;
  /** ISO date, shown exactly as entered — never adjusted. */
  date: string;
  sourceUrl?: string | null;
  lastChecked?: string | null;
  explanation?: string;
}
