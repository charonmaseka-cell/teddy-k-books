/**
 * Simple pay-statement arithmetic (brief 4.6.4). Pure functions, integer cents.
 *
 * This module formats employer-supplied payroll figures. It does not
 * determine tax withholding, run payroll, file returns or move wages.
 *   net pay = gross earnings - employee deductions
 */
import { isValidIsoDate } from "@/lib/compliance/dates";

export const PAYROLL_DISCLAIMER =
  "Payroll figures supplied by the employer. Tax calculations are not performed by Teddy K Books.";

export interface PayLineInput {
  label: string;
  amountCents: number;
}

export interface PayStatementInput {
  employeeName: string;
  employeeRef: string;
  payPeriodStart: string;
  payPeriodEnd: string;
  paymentDate: string;
  grossEarningsCents: number;
  earnings: PayLineInput[];
  hours?: number | null;
  hourlyRateCents?: number | null;
  deductions: PayLineInput[];
  deductionsComplete: boolean;
  ytd?: { grossCents: number; deductionsCents: number; netCents: number } | null;
}

export interface ComputedPayStatement {
  employeeName: string;
  employeeRef: string;
  payPeriodStart: string;
  payPeriodEnd: string;
  paymentDate: string;
  earnings: PayLineInput[];
  grossEarningsCents: number;
  deductions: PayLineInput[];
  totalDeductionsCents: number;
  netCents: number;
  hours: number | null;
  hourlyRateCents: number | null;
  ytd: { grossCents: number; deductionsCents: number; netCents: number } | null;
  disclaimer: string;
}

export type PayStatementResult =
  | { ok: true; statement: ComputedPayStatement }
  | { ok: false; errors: string[] };

function isNonNegativeInt(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

function sumLines(lines: PayLineInput[]): number {
  return lines.reduce((sum, line) => sum + line.amountCents, 0);
}

/**
 * Validate and compute a pay statement. Rejects inconsistent figures and
 * incomplete deduction information instead of assuming zero.
 */
export function computePayStatement(input: PayStatementInput): PayStatementResult {
  const errors: string[] = [];

  if (!input.employeeName.trim()) errors.push("Enter the employee name.");
  if (!input.employeeRef.trim()) errors.push("Enter the employee reference.");
  if (!isValidIsoDate(input.payPeriodStart)) errors.push("Enter the pay-period start date.");
  if (!isValidIsoDate(input.payPeriodEnd)) errors.push("Enter the pay-period end date.");
  if (!isValidIsoDate(input.paymentDate)) errors.push("Enter the payment date.");
  if (
    isValidIsoDate(input.payPeriodStart) &&
    isValidIsoDate(input.payPeriodEnd) &&
    input.payPeriodEnd < input.payPeriodStart
  ) {
    errors.push("The pay-period end date can't be before the start date.");
  }
  if (
    isValidIsoDate(input.payPeriodStart) &&
    isValidIsoDate(input.paymentDate) &&
    input.paymentDate < input.payPeriodStart
  ) {
    errors.push("The payment date can't be before the pay period starts.");
  }

  if (!Number.isInteger(input.grossEarningsCents) || input.grossEarningsCents <= 0) {
    errors.push("Enter gross earnings greater than zero.");
  }

  const earnings = input.earnings.map((line) => ({
    label: line.label.trim(),
    amountCents: line.amountCents,
  }));
  for (const line of earnings) {
    if (!line.label) errors.push("Every earnings line needs a label.");
    if (!isNonNegativeInt(line.amountCents)) errors.push(`Earnings line "${line.label || "?"}" has an invalid amount.`);
  }
  if (earnings.length > 0 && Number.isInteger(input.grossEarningsCents)) {
    const sum = sumLines(earnings);
    if (sum !== input.grossEarningsCents) {
      errors.push(
        `The earnings breakdown (${(sum / 100).toFixed(2)}) doesn't match gross earnings (${(input.grossEarningsCents / 100).toFixed(2)}).`,
      );
    }
  }

  const hours = input.hours ?? null;
  const hourlyRateCents = input.hourlyRateCents ?? null;
  if (hours !== null && (!Number.isFinite(hours) || hours <= 0)) {
    errors.push("Hours must be greater than zero when supplied.");
  }
  if (hourlyRateCents !== null && !isNonNegativeInt(hourlyRateCents)) {
    errors.push("The hourly rate is invalid.");
  }
  if ((hours === null) !== (hourlyRateCents === null)) {
    errors.push("Enter both hours and the hourly rate, or neither.");
  }

  // Missing deductions must not silently become zero: the owner confirms.
  if (!input.deductionsComplete) {
    errors.push(
      "Confirm the deduction list is complete (tick the box), or add the missing deductions.",
    );
  }
  const deductions = input.deductions.map((line) => ({
    label: line.label.trim(),
    amountCents: line.amountCents,
  }));
  for (const line of deductions) {
    if (!line.label) errors.push("Every deduction needs a label (for example Federal income tax).");
    if (!isNonNegativeInt(line.amountCents)) errors.push(`Deduction "${line.label || "?"}" has an invalid amount.`);
  }

  const totalDeductionsCents = deductions.every((d) => isNonNegativeInt(d.amountCents))
    ? sumLines(deductions)
    : 0;
  const netCents =
    Number.isInteger(input.grossEarningsCents) ? input.grossEarningsCents - totalDeductionsCents : 0;
  if (Number.isInteger(input.grossEarningsCents) && input.grossEarningsCents > 0 && netCents < 0) {
    errors.push("Deductions exceed gross earnings. Check the deduction amounts.");
  }

  let ytd: ComputedPayStatement["ytd"] = null;
  if (input.ytd) {
    const { grossCents, deductionsCents, netCents: ytdNet } = input.ytd;
    if (![grossCents, deductionsCents, ytdNet].every(isNonNegativeInt)) {
      errors.push("Year-to-date figures must be non-negative amounts.");
    } else {
      if (grossCents - deductionsCents !== ytdNet) {
        errors.push("Year-to-date figures are inconsistent: gross minus deductions must equal net.");
      }
      if (grossCents < input.grossEarningsCents) {
        errors.push("Year-to-date gross can't be less than this period's gross earnings.");
      }
      ytd = { grossCents, deductionsCents, netCents: ytdNet };
    }
  }

  if (errors.length > 0) return { ok: false, errors };

  const displayEarnings =
    earnings.length > 0
      ? earnings
      : [{ label: "Gross earnings", amountCents: input.grossEarningsCents }];

  return {
    ok: true,
    statement: {
      employeeName: input.employeeName.trim(),
      employeeRef: input.employeeRef.trim(),
      payPeriodStart: input.payPeriodStart,
      payPeriodEnd: input.payPeriodEnd,
      paymentDate: input.paymentDate,
      earnings: displayEarnings,
      grossEarningsCents: input.grossEarningsCents,
      deductions,
      totalDeductionsCents,
      netCents,
      hours,
      hourlyRateCents,
      ytd,
      disclaimer: PAYROLL_DISCLAIMER,
    },
  };
}

/** Parse a textarea of "Label | 123.45" lines into pay lines. Empty text → []. */
export function parsePayLines(text: string): { ok: true; lines: PayLineInput[] } | { ok: false; error: string } {
  const lines: PayLineInput[] = [];
  const rows = text
    .split(/\r?\n/)
    .map((row) => row.trim())
    .filter(Boolean);
  for (const row of rows) {
    const parts = row.split("|");
    if (parts.length !== 2) {
      return { ok: false, error: `Use "Label | Amount" on each line. Problem line: ${row}` };
    }
    const label = parts[0].trim();
    const amount = parts[1].trim().replace(/^\$/, "").replace(/,/g, "");
    if (!label) return { ok: false, error: `Missing label in: ${row}` };
    if (!/^\d+(\.\d{1,2})?$/.test(amount)) {
      return { ok: false, error: `Enter a positive amount like 1250.00 in: ${row}` };
    }
    const [whole, fraction = ""] = amount.split(".");
    const cents = Number(whole) * 100 + Number((fraction + "00").slice(0, 2));
    if (!Number.isSafeInteger(cents) || cents < 0) {
      return { ok: false, error: `Invalid amount in: ${row}` };
    }
    lines.push({ label: label.slice(0, 80), amountCents: cents });
  }
  return { ok: true, lines };
}

/** Subject and plain-text body for a pay-statement email. Deterministic. */
export function buildPayStatementEmail(input: {
  businessName: string;
  employeeName: string;
  periodStart: string; // MM/DD/YYYY
  periodEnd: string;
  paymentDate: string;
  net: string; // e.g. "1,234.56" or "1234.56"
}): { subject: string; body: string } {
  return {
    subject: `Pay statement for ${input.periodStart} – ${input.periodEnd} from ${input.businessName}`,
    body: [
      `Hi ${input.employeeName},`,
      "",
      `Please find attached your pay statement for ${input.periodStart} to ${input.periodEnd}, payment date ${input.paymentDate}.`,
      `Net pay: USD ${input.net}.`,
      "",
      PAYROLL_DISCLAIMER,
      "",
      input.businessName,
    ].join("\n"),
  };
}
