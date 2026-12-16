import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { InvoiceStatusPill } from "@/components/pill";
import { formatDate, formatMoney, todayIso } from "@/lib/format";
import { balanceDueCents, parseMoneyToCents } from "@/lib/invoices/money";
import { invoiceStatus, type InvoiceStatus } from "@/lib/invoices/status";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Invoices · Teddy K Books" };

async function InvoicesContent() {
  await connection();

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

  const { data: invoices } = await supabase
    .from("invoices")
    .select("id, number, issue_date, due_date, status, total, customers(name), payments(amount)")
    .eq("business_id", business.id)
    .order("number", { ascending: false });

  const today = todayIso();

  const rows = (invoices ?? []).map((row) => {
    const customer = Array.isArray(row.customers) ? row.customers[0] : row.customers;
    const totalCents = parseMoneyToCents(String(row.total ?? 0));
    const paidCents = (row.payments ?? []).reduce(
      (sum: number, p: { amount: number | string }) =>
        sum + parseMoneyToCents(String(p.amount)),
      0,
    );
    const status = invoiceStatus(
      {
        status: row.status as InvoiceStatus,
        dueDate: row.due_date as string,
        totalCents,
        paidCents,
      },
      today,
    );
    return {
      id: row.id as string,
      number: row.number as string,
      customer: (customer?.name as string) ?? "—",
      issueDate: row.issue_date as string,
      dueDate: row.due_date as string,
      totalCents,
      balanceCents: balanceDueCents(totalCents, paidCents),
      status,
    };
  });

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-semibold text-teal">Invoices</h1>
          <p className="mt-1 text-[15px] text-ink-muted">
            Create an invoice, download the PDF, and record payments as they arrive.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/customers"
            className="rounded-lg border border-teal px-4 py-2.5 text-sm font-medium text-teal hover:bg-mint"
          >
            Manage customers
          </Link>
          <Link
            href="/invoices/new"
            className="rounded-lg bg-teal px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-dark"
          >
            New invoice
          </Link>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="mt-6 rounded-lg bg-mint p-6 text-sm text-teal">
          No invoices yet. Add a customer, then create your first invoice.
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr className="bg-mint text-left text-teal">
                {["Invoice #", "Customer", "Issued", "Due", "Amount", "Balance", "Status"].map(
                  (heading) => (
                    <th
                      key={heading}
                      scope="col"
                      className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide"
                    >
                      {heading}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-line">
                  <td className="px-4 py-3">
                    <Link
                      href={`/invoices/${row.id}`}
                      className="font-medium text-teal hover:underline"
                    >
                      {row.number}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{row.customer}</td>
                  <td className="px-4 py-3">{formatDate(row.issueDate)}</td>
                  <td className="px-4 py-3">{formatDate(row.dueDate)}</td>
                  <td className="px-4 py-3 tabular-nums">
                    {formatMoney(row.totalCents / 100)}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    {row.balanceCents === 0 ? "—" : formatMoney(row.balanceCents / 100)}
                  </td>
                  <td className="px-4 py-3">
                    <InvoiceStatusPill status={row.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function InvoicesPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-lg bg-mint p-6 text-sm text-teal">Loading invoices…</div>
      }
    >
      <InvoicesContent />
    </Suspense>
  );
}
