import "server-only";
import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { hashBytes } from "@/lib/receipts/hash";
import type { AdminClient } from "@/lib/supabase/admin";
import { PayStatementPdfDocument, type PayStatementPdfData } from "./statement-pdf";

export interface RenderedPayStatementPdf {
  bytes: Uint8Array;
  sha256: string;
  ref: string;
  employeeName: string;
  employeeEmail: string | null;
  businessName: string;
  netCents: number;
  payPeriodStart: string;
  payPeriodEnd: string;
  paymentDate: string;
  status: string;
}

/** Render a pay-statement PDF from live data, scoped to the verified business. */
export async function renderPayStatementPdfForBusiness(
  admin: AdminClient,
  businessId: string,
  statementId: string,
): Promise<RenderedPayStatementPdf | null> {
  const { data: statement } = await admin
    .from("pay_statements")
    .select("*")
    .eq("id", statementId)
    .eq("business_id", businessId)
    .maybeSingle();
  if (!statement) return null;

  const [employeeResult, businessResult, linesResult] = await Promise.all([
    admin
      .from("payroll_employees")
      .select("name, employee_ref, email")
      .eq("id", statement.employee_id)
      .eq("business_id", businessId)
      .maybeSingle(),
    admin.from("businesses").select("name, address, email").eq("id", businessId).maybeSingle(),
    admin
      .from("pay_statement_lines")
      .select("kind, label, amount_cents, position")
      .eq("statement_id", statement.id)
      .order("position", { ascending: true }),
  ]);
  const employee = employeeResult.data;
  const business = businessResult.data;
  if (!employee || !business) return null;

  const lines = linesResult.data ?? [];
  const ytd =
    statement.ytd_gross_cents !== null &&
    statement.ytd_deductions_cents !== null &&
    statement.ytd_net_cents !== null
      ? {
          grossCents: Number(statement.ytd_gross_cents),
          deductionsCents: Number(statement.ytd_deductions_cents),
          netCents: Number(statement.ytd_net_cents),
        }
      : null;

  const data: PayStatementPdfData = {
    business: {
      name: business.name as string,
      address: (business.address as string | null) ?? null,
      email: (business.email as string | null) ?? null,
    },
    employee: { name: employee.name as string, ref: employee.employee_ref as string },
    ref: statement.ref as string,
    payPeriodStart: statement.pay_period_start as string,
    payPeriodEnd: statement.pay_period_end as string,
    paymentDate: statement.payment_date as string,
    earnings: lines
      .filter((line) => line.kind === "earning")
      .map((line) => ({ label: line.label as string, amountCents: Number(line.amount_cents) })),
    grossCents: Number(statement.gross_cents),
    deductions: lines
      .filter((line) => line.kind === "deduction")
      .map((line) => ({ label: line.label as string, amountCents: Number(line.amount_cents) })),
    totalDeductionsCents: Number(statement.total_deductions_cents),
    netCents: Number(statement.net_cents),
    hours: statement.hours === null ? null : Number(statement.hours),
    hourlyRateCents:
      statement.hourly_rate_cents === null ? null : Number(statement.hourly_rate_cents),
    ytd,
    status: statement.status as string,
  };

  const document = createElement(PayStatementPdfDocument, {
    data,
  }) as unknown as Parameters<typeof renderToBuffer>[0];
  const buffer = await renderToBuffer(document);
  const bytes = new Uint8Array(buffer);

  return {
    bytes,
    sha256: hashBytes(bytes),
    ref: data.ref,
    employeeName: data.employee.name,
    employeeEmail: (employee.email as string | null) ?? null,
    businessName: data.business.name,
    netCents: data.netCents,
    payPeriodStart: data.payPeriodStart,
    payPeriodEnd: data.payPeriodEnd,
    paymentDate: data.paymentDate,
    status: statement.status as string,
  };
}
