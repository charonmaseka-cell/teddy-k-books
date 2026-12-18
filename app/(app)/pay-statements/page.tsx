import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { formatDate, formatMoney } from "@/lib/format";
import { payStatementsEnabled } from "@/lib/features";
import { PAYROLL_DISCLAIMER } from "@/lib/payroll/statement";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Pay statements · Teddy K Books" };

const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  approved: "Approved",
  sent: "Sent",
  cancelled: "Cancelled",
};

async function PayStatementsContent() {
  await connection();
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

  const { data: statements } = await supabase
    .from("pay_statements")
    .select("id, ref, pay_period_start, pay_period_end, payment_date, net_cents, status, payroll_employees(name, employee_ref)")
    .eq("business_id", business.id)
    .order("created_at", { ascending: false });

  const rows = statements ?? [];

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-semibold text-teal">Pay statements</h1>
          <p className="mt-1 text-[15px] text-ink-muted">
            Formats payroll figures you supply into a branded statement. It does not calculate
            tax withholding, run payroll, file returns or move wages.
          </p>
        </div>
        <Link
          href="/pay-statements/new"
          className="rounded-lg bg-teal px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-dark"
        >
          New pay statement
        </Link>
      </div>

      {rows.length === 0 ? (
        <p className="mt-6 rounded-lg bg-mint p-6 text-sm text-teal">
          No pay statements yet. Use “New pay statement” to enter the payroll figures.
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr className="bg-mint text-left text-teal">
                {["Ref", "Employee", "Pay period", "Payment date", "Net pay", "Status"].map(
                  (heading, index) => (
                    <th
                      key={heading}
                      scope="col"
                      className={`px-4 py-2.5 text-xs font-semibold uppercase tracking-wide ${
                        index === 4 ? "text-right" : ""
                      }`}
                    >
                      {heading}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const employee = Array.isArray(row.payroll_employees)
                  ? row.payroll_employees[0]
                  : row.payroll_employees;
                return (
                  <tr key={row.id} className="border-b border-line">
                    <td className="px-4 py-3">
                      <Link href={`/pay-statements/${row.id}`} className="font-medium text-teal hover:underline">
                        {row.ref}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      {employee?.name ?? "—"}{" "}
                      <span className="text-xs text-ink-muted">{employee?.employee_ref}</span>
                    </td>
                    <td className="px-4 py-3">
                      {formatDate(row.pay_period_start)} – {formatDate(row.pay_period_end)}
                    </td>
                    <td className="px-4 py-3">{formatDate(row.payment_date)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatMoney(Number(row.net_cents) / 100)}
                    </td>
                    <td className="px-4 py-3">{STATUS_LABELS[row.status as string] ?? row.status}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <p className="mt-4 text-xs text-ink-muted">{PAYROLL_DISCLAIMER}</p>
    </div>
  );
}

export default function PayStatementsPage() {
  return (
    <Suspense
      fallback={<div className="rounded-lg bg-mint p-6 text-sm text-teal">Loading pay statements…</div>}
    >
      <PayStatementsContent />
    </Suspense>
  );
}
