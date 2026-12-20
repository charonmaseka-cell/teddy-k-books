import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { formatDate, formatMoney } from "@/lib/format";
import { payStatementEmailEnabled, payStatementsEnabled } from "@/lib/features";
import { PAYROLL_DISCLAIMER } from "@/lib/payroll/statement";
import { createClient } from "@/lib/supabase/server";
import {
  approveAndSendPayStatementEmail,
  cancelPayStatementEmail,
  preparePayStatementEmail,
} from "../actions";

export const metadata = { title: "Pay statement · Teddy K Books" };

const DRAFT_LABELS: Record<string, string> = {
  draft: "Draft — awaiting your approval",
  approved: "Approved",
  queued: "Queued",
  sent: "Sent (accepted by provider)",
  delivered: "Delivered",
  failed: "Failed",
  uncertain: "Uncertain — check before retrying",
  cancelled: "Cancelled",
  superseded: "Superseded — document changed",
  expired: "Expired",
};

const STATEMENT_LABELS: Record<string, string> = {
  draft: "Draft",
  approved: "Approved",
  sent: "Sent",
  cancelled: "Cancelled",
};

async function PayStatementContent({
  id,
  notice,
  error,
}: {
  id: string;
  notice: string | null;
  error: string | null;
}) {
  await connection();
  if (!payStatementsEnabled()) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: business } = await supabase
    .from("businesses")
    .select("id, name")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!business) redirect("/onboarding");

  const { data: statement } = await supabase
    .from("pay_statements")
    .select("*, payroll_employees(name, employee_ref, email)")
    .eq("id", id)
    .eq("business_id", business.id)
    .maybeSingle();
  if (!statement) notFound();

  // Email history is only loaded when pay-statement email is enabled, so the
  // PDF-only flow works without the email tables being queried.
  const showEmail = payStatementEmailEnabled();
  const [linesResult, draftsResult, sendsResult] = await Promise.all([
    supabase
      .from("pay_statement_lines")
      .select("kind, label, amount_cents, position")
      .eq("statement_id", statement.id)
      .order("position", { ascending: true }),
    showEmail
      ? supabase
          .from("email_drafts")
          .select("ref, status, recipient_email, subject, body_text, created_at")
          .eq("business_id", business.id)
          .eq("kind", "pay_statement")
          .eq("related_id", statement.id)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: null }),
    showEmail
      ? supabase
          .from("outbound_emails")
          .select("status, recipient_email, created_at, error")
          .eq("business_id", business.id)
          .eq("kind", "pay_statement")
          .eq("related_id", statement.id)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: null }),
  ]);

  const employee = Array.isArray(statement.payroll_employees)
    ? statement.payroll_employees[0]
    : statement.payroll_employees;
  const lines = linesResult.data ?? [];
  const earnings = lines.filter((l) => l.kind === "earning");
  const deductions = lines.filter((l) => l.kind === "deduction");
  const drafts = draftsResult.data ?? [];
  const sends = sendsResult.data ?? [];
  const money = (cents: number | string) => formatMoney(Number(cents) / 100);

  return (
    <div className="max-w-3xl">
      <Link href="/pay-statements" className="text-sm font-medium text-teal hover:underline">
        ← Pay statements
      </Link>

      {notice && (
        <p role="status" className="mt-4 rounded-md bg-mint p-4 text-sm text-teal">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-semibold text-teal">Pay statement {statement.ref}</h1>
          <p className="mt-1 text-[15px] text-ink-muted">
            {employee?.name} ({employee?.employee_ref}) ·{" "}
            {formatDate(statement.pay_period_start)} – {formatDate(statement.pay_period_end)} ·
            Payment date {formatDate(statement.payment_date)}
          </p>
          <p className="mt-2 inline-block rounded bg-mint px-2 py-0.5 text-xs font-medium text-teal">
            {STATEMENT_LABELS[statement.status as string] ?? statement.status}
          </p>
        </div>
        <a
          href={`/pay-statements/${statement.id}/pdf`}
          className="rounded-lg bg-teal px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-dark"
        >
          Download PDF
        </a>
      </div>

      <section aria-label="Pay figures" className="mt-6">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-mint text-left text-teal">
              <th scope="col" className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide">
                {statement.hours !== null && statement.hourly_rate_cents !== null
                  ? `Earnings (${Number(statement.hours)} hours at ${money(statement.hourly_rate_cents)})`
                  : "Earnings"}
              </th>
              <th scope="col" className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wide">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {earnings.map((line, index) => (
              <tr key={`e-${index}`} className="border-b border-line">
                <td className="px-4 py-3">{line.label}</td>
                <td className="px-4 py-3 text-right tabular-nums">{money(line.amount_cents)}</td>
              </tr>
            ))}
            <tr className="border-b border-line font-semibold">
              <td className="px-4 py-3">Gross earnings</td>
              <td className="px-4 py-3 text-right tabular-nums">{money(statement.gross_cents)}</td>
            </tr>
          </tbody>
        </table>

        <table className="mt-6 w-full border-collapse text-sm">
          <thead>
            <tr className="bg-mint text-left text-teal">
              <th scope="col" className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide">
                Employee deductions (supplied by employer)
              </th>
              <th scope="col" className="px-4 py-2.5 text-right text-xs font-semibold uppercase tracking-wide">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {deductions.length === 0 ? (
              <tr className="border-b border-line">
                <td colSpan={2} className="px-4 py-3 text-ink-muted">
                  No deductions supplied.
                </td>
              </tr>
            ) : (
              deductions.map((line, index) => (
                <tr key={`d-${index}`} className="border-b border-line">
                  <td className="px-4 py-3">{line.label}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{money(line.amount_cents)}</td>
                </tr>
              ))
            )}
            <tr className="border-b border-line font-semibold">
              <td className="px-4 py-3">Total deductions</td>
              <td className="px-4 py-3 text-right tabular-nums">{money(statement.total_deductions_cents)}</td>
            </tr>
          </tbody>
        </table>

        <dl className="mt-4 ml-auto max-w-xs rounded-lg bg-mint px-5 py-4 text-sm">
          <div className="flex justify-between font-semibold text-teal">
            <dt>Net pay</dt>
            <dd className="tabular-nums">{money(statement.net_cents)}</dd>
          </div>
          <p className="mt-1 text-xs text-ink-muted">Net pay = gross earnings − employee deductions.</p>
        </dl>

        {statement.ytd_gross_cents !== null && (
          <dl className="mt-4 ml-auto max-w-xs text-sm">
            <div className="flex justify-between">
              <dt className="text-teal">YTD gross</dt>
              <dd className="tabular-nums">{money(statement.ytd_gross_cents)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-teal">YTD deductions</dt>
              <dd className="tabular-nums">{money(statement.ytd_deductions_cents)}</dd>
            </div>
            <div className="flex justify-between font-semibold text-teal">
              <dt>YTD net</dt>
              <dd className="tabular-nums">{money(statement.ytd_net_cents)}</dd>
            </div>
          </dl>
        )}
      </section>

      <p className="mt-4 rounded-md bg-amber-soft/60 p-3 text-sm text-ink">{PAYROLL_DISCLAIMER}</p>
      <p className="mt-1 text-xs text-ink-muted">
        {showEmail
          ? "Generating or emailing a statement does not mark wages as paid and does not add an expense."
          : "Generating a statement does not mark wages as paid and does not add an expense."}
      </p>

      {showEmail && (
      <section aria-labelledby="pay-email-heading" className="mt-8">
        <h2 id="pay-email-heading" className="font-display text-2xl font-semibold text-teal">
          Email this statement
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Preparing a draft shows the exact PDF, employee recipient and message. Nothing is sent
          until you approve that draft.
        </p>
        {employee?.email ? (
          <form action={preparePayStatementEmail} className="mt-3">
            <input type="hidden" name="statement_id" value={statement.id} />
            <button
              type="submit"
              className="rounded-lg border border-teal px-4 py-2.5 text-sm font-medium text-teal hover:bg-mint"
            >
              Prepare email draft to {employee.email}
            </button>
          </form>
        ) : (
          <p className="mt-3 text-sm text-ink-muted">
            No employee email is saved. Create the statement with an employee email to send it.
          </p>
        )}

        {drafts.length > 0 && (
          <ul className="mt-4 flex flex-col gap-3">
            {drafts.map((draft) => (
              <li key={draft.ref} className="rounded-lg border border-line bg-white p-4 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold text-teal">
                    {draft.ref} · {draft.subject}
                  </p>
                  <span className="text-xs text-ink-muted">
                    {DRAFT_LABELS[draft.status as string] ?? draft.status} ·{" "}
                    {formatDate(String(draft.created_at).slice(0, 10))}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink-muted">To: {draft.recipient_email}</p>
                <pre className="mt-2 whitespace-pre-wrap rounded bg-cream p-3 font-sans text-xs text-ink">
                  {draft.body_text}
                </pre>
                {draft.status === "draft" && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <form action={approveAndSendPayStatementEmail}>
                      <input type="hidden" name="statement_id" value={statement.id} />
                      <input type="hidden" name="ref" value={draft.ref} />
                      <button
                        type="submit"
                        className="rounded-md bg-teal px-3 py-2 text-xs font-medium text-white hover:bg-teal-dark"
                      >
                        Approve and send {draft.ref}
                      </button>
                    </form>
                    <form action={cancelPayStatementEmail}>
                      <input type="hidden" name="statement_id" value={statement.id} />
                      <input type="hidden" name="ref" value={draft.ref} />
                      <button
                        type="submit"
                        className="rounded-md border border-teal px-3 py-2 text-xs font-medium text-teal hover:bg-mint"
                      >
                        Cancel
                      </button>
                    </form>
                    <a
                      href={`/pay-statements/${statement.id}/pdf`}
                      className="rounded-md border border-line px-3 py-2 text-xs font-medium text-teal hover:bg-mint"
                    >
                      View exact PDF
                    </a>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        {sends.length > 0 && (
          <>
            <h3 className="mt-6 text-sm font-semibold uppercase tracking-wide text-ink">
              Sending history
            </h3>
            <ul className="mt-2 flex flex-col">
              {sends.map((send, index) => (
                <li
                  key={`${send.created_at}-${index}`}
                  className="flex flex-col gap-1 border-b border-line py-2 text-sm sm:flex-row sm:justify-between"
                >
                  <span>
                    To {send.recipient_email}
                    {send.error && <span className="block text-xs text-red-700">{send.error}</span>}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {DRAFT_LABELS[send.status as string] ?? send.status} ·{" "}
                    {formatDate(String(send.created_at).slice(0, 10))}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      )}
    </div>
  );
}

export default async function PayStatementPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string; error?: string }>;
}) {
  const { id } = await params;
  const { notice, error } = await searchParams;
  return (
    <Suspense
      fallback={<div className="rounded-lg bg-mint p-6 text-sm text-teal">Loading pay statement…</div>}
    >
      <PayStatementContent id={id} notice={notice ?? null} error={error ?? null} />
    </Suspense>
  );
}
