/**
 * Compliance engine: profile + today's date → obligations with due dates.
 * Pure functions only — no database, no UI, no I/O.
 */

import { addDays, addMonths, diffInDays, parseIsoDate, yearOf } from "./dates";
import { usFederalPack } from "./us-federal";
import { usTexasPack } from "./us-tx";
import type {
  ComplianceProfile,
  Obligation,
  ObligationStatus,
  ObligationStatusRecord,
  OwnerEnteredEntry,
  Rule,
  RulesPack,
} from "./types";

export const PACKS: readonly RulesPack[] = [usFederalPack, usTexasPack];

export const DUE_SOON_DAYS = 14;

export interface GenerateOptions {
  /** How many months ahead to generate. Default 12 (BRIEF 4.2). */
  months?: number;
  /** Dates the owner entered for states without a rules pack (shown unchanged). */
  ownerEntered?: readonly OwnerEnteredEntry[];
  /**
   * Also include obligations due in the last N days so overdue items stay
   * visible (0 by default). Done items keep status "done".
   */
  lookbackDays?: number;
  /** Done ticks and date overrides keyed by obligation id. */
  statusRecords?: Readonly<Record<string, ObligationStatusRecord>>;
}

/**
 * Status of an obligation on a given day.
 * - done: the owner ticked it off.
 * - needs_info: the profile lacks a fact, so there is no date yet.
 * - overdue: effective date is before today.
 * - due_soon: effective date is within 14 days (inclusive).
 * - upcoming: anything later.
 * The owner's override date, when present, replaces the computed due date.
 */
export function computeStatus(
  obligation: Pick<Obligation, "dueDate" | "unresolved">,
  todayIso: string,
  record?: ObligationStatusRecord,
): ObligationStatus {
  if (record?.status === "done") return "done";
  if (obligation.unresolved) return "needs_info";

  const effectiveDate = record?.overrideDate ?? obligation.dueDate;
  if (!effectiveDate) return "needs_info";

  const days = diffInDays(todayIso, effectiveDate);
  if (days < 0) return "overdue";
  if (days <= DUE_SOON_DAYS) return "due_soon";
  return "upcoming";
}

function obligationsForRule(
  rule: Rule,
  pack: RulesPack,
  profile: ComplianceProfile,
  fromIso: string,
  toIso: string,
  firstYear: number,
  lastYear: number,
): Obligation[] {
  const out: Obligation[] = [];
  const baseTags = rule.baseTags?.(profile) ?? [];
  const baseNotes = rule.baseNotes?.(profile) ?? [];

  // An explicit task when the profile lacks the facts for a date.
  const unresolved = rule.unresolved?.(profile) ?? null;
  if (unresolved) {
    out.push({
      id: `${rule.key}:${unresolved.period}`,
      ruleKey: rule.key,
      jurisdiction: rule.jurisdiction,
      title: unresolved.title,
      period: unresolved.period,
      statutoryDate: null,
      dueDate: null,
      unresolved: true,
      resolution: unresolved.resolution,
      status: "needs_info",
      sourceUrl: rule.sourceUrl,
      lastChecked: rule.lastChecked,
      explanation: rule.explanation,
      coverage: rule.coverage,
      tags: baseTags,
      notes: baseNotes,
    });
  }

  for (let year = firstYear; year <= lastYear; year++) {
    for (const occurrence of rule.dueDates(year, profile)) {
      const decision = rule.decision?.(profile, year, occurrence) ?? { include: true };
      if (!decision.include) continue;

      // Each pack applies its OWN business-day rule and calendar.
      const dueDate = pack.adjust(occurrence.date);
      if (dueDate < fromIso || dueDate > toIso) continue;

      const tags = [...baseTags, ...(decision.tags ?? [])];
      const notes = [...baseNotes, ...(decision.notes ?? [])];

      out.push({
        id: `${rule.key}:${occurrence.period}`,
        ruleKey: rule.key,
        jurisdiction: rule.jurisdiction,
        title: rule.title,
        period: occurrence.period,
        statutoryDate: occurrence.date,
        dueDate,
        unresolved: false,
        status: "upcoming",
        sourceUrl: rule.sourceUrl,
        lastChecked: rule.lastChecked,
        explanation: rule.explanation,
        coverage: rule.coverage,
        tags,
        notes,
      });
    }
  }

  return out;
}

/**
 * Generate the obligations due in the window [today, today + months].
 * Owner-entered dates for states without a pack are returned exactly as
 * entered — never adjusted for weekends or holidays.
 */
export function generateObligations(
  profile: ComplianceProfile,
  todayIso: string,
  options: GenerateOptions = {},
): Obligation[] {
  // Validate today up front.
  parseIsoDate(todayIso);

  const months = options.months ?? 12;
  const fromIso = addDays(todayIso, -(options.lookbackDays ?? 0));
  const toIso = addMonths(todayIso, months);

  const firstYear = yearOf(fromIso) - 1;
  const lastYear = yearOf(toIso) + 1;

  const obligations: Obligation[] = [];

  for (const pack of PACKS) {
    for (const rule of pack.rules) {
      if (!rule.appliesWhen(profile)) continue;
      obligations.push(
        ...obligationsForRule(
          rule,
          pack,
          profile,
          fromIso,
          toIso,
          firstYear,
          lastYear,
        ),
      );
    }
  }

  // Owner-entered dates for other states: shown exactly as entered.
  for (const entry of options.ownerEntered ?? []) {
    if (entry.date < fromIso || entry.date > toIso) continue;
    obligations.push({
      id: `owner-entered:${entry.key}`,
      ruleKey: "owner-entered",
      jurisdiction: "owner-entered",
      title: entry.title,
      period: entry.key,
      statutoryDate: entry.date,
      dueDate: entry.date,
      unresolved: false,
      status: "upcoming",
      sourceUrl: entry.sourceUrl ?? null,
      lastChecked: entry.lastChecked ?? null,
      explanation:
        entry.explanation ??
        "Date entered by you for a state that does not have a rules pack yet. It is shown exactly as entered.",
      coverage: "complete",
      tags: ["owner-entered"],
      notes: [],
    });
  }

  for (const obligation of obligations) {
    obligation.status = computeStatus(
      obligation,
      todayIso,
      options.statusRecords?.[obligation.id],
    );
  }

  obligations.sort((a, b) => {
    if (a.unresolved !== b.unresolved) return a.unresolved ? 1 : -1;
    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
      return a.dueDate < b.dueDate ? -1 : 1;
    }
    if (a.title !== b.title) return a.title < b.title ? -1 : 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  return obligations;
}

export { usFederalPack, usTexasPack };
export * from "./types";
export * from "./dates";
export {
  adjustFederalDate,
  adjustTexasDate,
  isFederalHoliday,
  isTexasHoliday,
} from "./holidays";
export {
  BOI_NOTE,
  FEDERAL_RULES,
  PAYROLL_COVERAGE_GAPS,
  PAYROLL_PARTIAL_COVERAGE_LABEL,
  getNotices,
  getPayrollNotice,
} from "./us-federal";
export {
  TEXAS_RULES,
  isTexasFranchiseTaxableEntity,
  isTexasRelevant,
} from "./us-tx";
