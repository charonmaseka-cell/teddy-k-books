"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { payStatementEmailEnabled, payStatementsEnabled } from "@/lib/features";
import { buildPayStatementEmail, computePayStatement, parsePayLines } from "@/lib/payroll/statement";
import { handleSendPayStatementDraft } from "@/lib/payroll/email";
import { renderPayStatementPdfForBusiness } from "@/lib/payroll/pdf-service";
import { formatDate } from "@/lib/format";
import { centsToDecimalString, parseMoneyToCents } from "@/lib/invoices/money";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { EMAIL_DRAFT_TTL_MS, nextEmailRef } from "@/lib/whatsapp/invoice-email";

export type PayStatementFormState = { errors: string[] } | null;

async function getOwnedBusiness() {
  if (!payStatementsEnabled()) notFound();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: business } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!business) redirect("/onboarding");
  return business.id as string;
}

function parseOptionalMoney(raw: string): number | null | "invalid" {
  const value = raw.trim();
  if (!value) return null;
  try {
    return parseMoneyToCents(value);
  } catch {
    return "invalid";
  }
}

/** Create a draft pay statement from employer-supplied figures. */
export async function createPayStatement(
  _prev: PayStatementFormState,
  formData: FormData,
): Promise<PayStatementFormState> {
  const businessId = await getOwnedBusiness();

  const employeeName = String(formData.get("employee_name") ?? "").trim();
  const employeeRef = String(formData.get("employee_ref") ?? "").trim();
  // The email field only exists when pay-statement email is enabled (PDF-only otherwise).
  const employeeEmail = payStatementEmailEnabled()
    ? String(formData.get("employee_email") ?? "").trim()
    : "";

  const earningsParsed = parsePayLines(String(formData.get("earnings_text") ?? ""));
  const deductionsParsed = parsePayLines(String(formData.get("deductions_text") ?? ""));
  if (!earningsParsed.ok) return { errors: [earningsParsed.error] };
  if (!deductionsParsed.ok) return { errors: [deductionsParsed.error] };

  let grossCents = 0;
  try {
    grossCents = parseMoneyToCents(String(formData.get("gross") ?? ""));
  } catch {
    return { errors: ["Enter gross earnings like 2500.00."] };
  }

  const hoursRaw = String(formData.get("hours") ?? "").trim();
  const hours = hoursRaw ? Number(hoursRaw) : null;
  const hourlyRate = parseOptionalMoney(String(formData.get("hourly_rate") ?? ""));
  if (hourlyRate === "invalid") return { errors: ["Enter the hourly rate like 25.00."] };
  if (hours !== null && !Number.isFinite(hours)) return { errors: ["Enter hours as a number."] };

  const ytdRaw = ["ytd_gross", "ytd_deductions", "ytd_net"].map((name) =>
    String(formData.get(name) ?? "").trim(),
  );
  let ytd: { grossCents: number; deductionsCents: number; netCents: number } | null = null;
  if (ytdRaw.some(Boolean)) {
    const parsed = ytdRaw.map(parseOptionalMoney);
    if (parsed.some((v) => v === null || v === "invalid")) {
      return { errors: ["Enter all three year-to-date figures, or leave them all blank."] };
    }
    ytd = {
      grossCents: parsed[0] as number,
      deductionsCents: parsed[1] as number,
      netCents: parsed[2] as number,
    };
  }

  const result = computePayStatement({
    employeeName,
    employeeRef,
    payPeriodStart: String(formData.get("pay_period_start") ?? "").trim(),
    payPeriodEnd: String(formData.get("pay_period_end") ?? "").trim(),
    paymentDate: String(formData.get("payment_date") ?? "").trim(),
    grossEarningsCents: grossCents,
    earnings: earningsParsed.lines,
    hours,
    hourlyRateCents: hourlyRate,
    deductions: deductionsParsed.lines,
    deductionsComplete: formData.get("deductions_complete") === "on",
    ytd,
  });
  if (!result.ok) return { errors: result.errors };
  const s = result.statement;

  if (employeeEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(employeeEmail)) {
    return { errors: ["Enter a valid employee email address, or leave it blank."] };
  }

  const supabase = await createClient();

  // Reuse the saved employee record for this business (match by reference).
  const { data: existingEmployee } = await supabase
    .from("payroll_employees")
    .select("id")
    .eq("business_id", businessId)
    .eq("employee_ref", s.employeeRef)
    .maybeSingle();
  let employeeId = existingEmployee?.id as string | undefined;
  if (employeeId) {
    await supabase
      .from("payroll_employees")
      .update({ name: s.employeeName, ...(employeeEmail ? { email: employeeEmail } : {}) })
      .eq("id", employeeId)
      .eq("business_id", businessId);
  } else {
    const { data: inserted, error } = await supabase
      .from("payroll_employees")
      .insert({
        business_id: businessId,
        name: s.employeeName,
        employee_ref: s.employeeRef,
        email: employeeEmail || null,
      })
      .select("id")
      .single();
    if (error || !inserted) {
      console.error("[createPayStatement] employee", error?.message);
      return { errors: ["Couldn't save the employee. Please try again."] };
    }
    employeeId = inserted.id as string;
  }

  const { data: existingRefs } = await supabase
    .from("pay_statements")
    .select("ref")
    .eq("business_id", businessId)
    .like("ref", "P-%");
  let maxRef = 0;
  for (const row of existingRefs ?? []) {
    const n = Number(String(row.ref).replace(/^P-/, ""));
    if (Number.isInteger(n) && n > maxRef) maxRef = n;
  }
  const ref = `P-${String(maxRef + 1).padStart(3, "0")}`;

  const { data: statement, error: statementError } = await supabase
    .from("pay_statements")
    .insert({
      business_id: businessId,
      employee_id: employeeId,
      ref,
      pay_period_start: s.payPeriodStart,
      pay_period_end: s.payPeriodEnd,
      payment_date: s.paymentDate,
      hours: s.hours,
      hourly_rate_cents: s.hourlyRateCents,
      gross_cents: s.grossEarningsCents,
      total_deductions_cents: s.totalDeductionsCents,
      net_cents: s.netCents,
      deductions_complete: true,
      ytd_gross_cents: s.ytd?.grossCents ?? null,
      ytd_deductions_cents: s.ytd?.deductionsCents ?? null,
      ytd_net_cents: s.ytd?.netCents ?? null,
      status: "draft",
    })
    .select("id")
    .single();
  if (statementError || !statement) {
    console.error("[createPayStatement] statement", statementError?.message);
    return { errors: ["Couldn't save the pay statement. Please try again."] };
  }

  const lineRows = [
    ...s.earnings.map((line, index) => ({
      statement_id: statement.id,
      kind: "earning",
      label: line.label,
      amount_cents: line.amountCents,
      position: index,
    })),
    ...s.deductions.map((line, index) => ({
      statement_id: statement.id,
      kind: "deduction",
      label: line.label,
      amount_cents: line.amountCents,
      position: index,
    })),
  ];
  if (lineRows.length > 0) {
    const { error: linesError } = await supabase.from("pay_statement_lines").insert(lineRows);
    if (linesError) {
      console.error("[createPayStatement] lines", linesError.message);
      await supabase.from("pay_statements").delete().eq("id", statement.id).eq("business_id", businessId);
      return { errors: ["Couldn't save the pay statement lines. Please try again."] };
    }
  }

  revalidatePath("/pay-statements");
  redirect(`/pay-statements/${statement.id}`);
}

/** Web: prepare email draft P-### for a saved statement (nothing sent yet). */
export async function preparePayStatementEmail(formData: FormData): Promise<void> {
  if (!payStatementEmailEnabled()) notFound();
  const businessId = await getOwnedBusiness();
  const statementId = String(formData.get("statement_id") ?? "");
  const back = `/pay-statements/${statementId}`;
  const admin = createAdminClient();

  const pdf = await renderPayStatementPdfForBusiness(admin, businessId, statementId);
  if (!pdf) redirect(`${back}?error=${encodeURIComponent("Pay statement not found.")}`);
  if (!pdf.employeeEmail) {
    redirect(`${back}?error=${encodeURIComponent("Add an employee email address first.")}`);
  }

  const email = buildPayStatementEmail({
    businessName: pdf.businessName,
    employeeName: pdf.employeeName,
    periodStart: formatDate(pdf.payPeriodStart),
    periodEnd: formatDate(pdf.payPeriodEnd),
    paymentDate: formatDate(pdf.paymentDate),
    net: centsToDecimalString(pdf.netCents),
  });
  const ref = await nextEmailRef(admin, businessId, "P");
  const nowIso = new Date().toISOString();
  const { error } = await admin.from("email_drafts").insert({
    business_id: businessId,
    kind: "pay_statement",
    related_id: statementId,
    ref,
    status: "draft",
    recipient_email: pdf.employeeEmail,
    subject: email.subject,
    body_text: email.body,
    pdf_sha256: pdf.sha256,
    expires_at: new Date(Date.parse(nowIso) + EMAIL_DRAFT_TTL_MS).toISOString(),
  });
  if (error) {
    console.error("[preparePayStatementEmail]", error.message);
    redirect(`${back}?error=${encodeURIComponent("Couldn't prepare the email draft.")}`);
  }
  revalidatePath(back);
  redirect(`${back}?notice=${encodeURIComponent(`Draft ${ref} prepared. Review the PDF, recipient and message, then approve to send.`)}`);
}

/** Web: approve the exact draft and send it once (same rules as SEND P-###). */
export async function approveAndSendPayStatementEmail(formData: FormData): Promise<void> {
  if (!payStatementEmailEnabled()) notFound();
  const businessId = await getOwnedBusiness();
  const statementId = String(formData.get("statement_id") ?? "");
  const ref = String(formData.get("ref") ?? "");
  const back = `/pay-statements/${statementId}`;
  const admin = createAdminClient();
  const message = await handleSendPayStatementDraft(admin, businessId, ref, new Date().toISOString());
  revalidatePath(back);
  redirect(`${back}?notice=${encodeURIComponent(message)}`);
}

/** Web: cancel a draft that has not been sent. */
export async function cancelPayStatementEmail(formData: FormData): Promise<void> {
  if (!payStatementEmailEnabled()) notFound();
  const businessId = await getOwnedBusiness();
  const statementId = String(formData.get("statement_id") ?? "");
  const ref = String(formData.get("ref") ?? "");
  const back = `/pay-statements/${statementId}`;
  const admin = createAdminClient();
  await admin
    .from("email_drafts")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
    .eq("business_id", businessId)
    .eq("kind", "pay_statement")
    .eq("ref", ref)
    .eq("status", "draft");
  revalidatePath(back);
  redirect(`${back}?notice=${encodeURIComponent(`Cancelled ${ref}. Nothing was sent.`)}`);
}
