import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import {
  HomeDashboard,
  type HomeDeadline,
  type HomeInvoice,
} from "@/components/home-dashboard";
import { DEFAULT_SET_ASIDE_RATE, sumCashOut } from "@/lib/cash";
import { generateObligations } from "@/lib/compliance/engine";
import { splitDeadlines } from "@/lib/compliance/grouping";
import { todayIso } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Home · Teddy K Books" };

async function DashboardContent() {
  // Auth-gated page: render at request time, never during prerendering.
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: business } = await supabase
    .from("businesses")
    .select("*")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!business) redirect("/onboarding");

  const [invoicesResult, paymentsResult, expensesResult, statusResult] = await Promise.all([
    supabase
      .from("invoices")
      .select("id, number, issue_date, status, total, customers(name)")
      .eq("business_id", business.id)
      .order("issue_date", { ascending: false })
      .limit(5),
    supabase
      .from("payments")
      .select("amount, invoices!inner(business_id)")
      .eq("invoices.business_id", business.id),
    // Cash out: confirmed expenses; sumCashOut excludes rows linked to
    // another expense (a "same expense, link them" duplicate counts once).
    supabase
      .from("expenses")
      .select("amount, linked_expense_id")
      .eq("business_id", business.id)
      .eq("confirmed", true),
    supabase
      .from("obligation_status")
      .select("obligation_key, period, status, override_date")
      .eq("business_id", business.id),
  ]);

  const invoices: HomeInvoice[] = (invoicesResult.data ?? []).map((row) => {
    const customer = Array.isArray(row.customers) ? row.customers[0] : row.customers;
    return {
      id: row.id as string,
      number: row.number as string,
      customer: (customer?.name as string) ?? "—",
      date: row.issue_date as string,
      amount: Number(row.total ?? 0),
      status: row.status as string,
    };
  });

  const cashIn = (paymentsResult.data ?? []).reduce(
    (sum, row) => sum + Number(row.amount ?? 0),
    0,
  );
  const cashOut = sumCashOut(
    (expensesResult.data ?? []).map((row) => ({
      amount: row.amount as string | number,
      linkedExpenseId: (row.linked_expense_id as string | null) ?? null,
    })),
  );

  const today = todayIso();
  const obligations = generateObligations(business, today, {
    lookbackDays: 30,
    statusRecords: Object.fromEntries(
      (statusResult.data ?? []).map((row) => [
        `${row.obligation_key}:${row.period}`,
        { status: row.status as "upcoming" | "done", overrideDate: row.override_date },
      ]),
    ),
  });

  const toDeadline = (o: (typeof obligations)[number]): HomeDeadline => ({
    id: o.id,
    title: o.title,
    dueDate: o.dueDate as string,
    sourceUrl: o.sourceUrl,
    lastChecked: o.lastChecked,
    tags: o.tags,
    notes: o.notes,
  });

  // Overdue = past due, not done (last 30 days); Coming up = today onwards.
  const { overdue: overdueItems, comingUp } = splitDeadlines(obligations, today);
  const overdue: HomeDeadline[] = overdueItems.map(toDeadline);
  const deadlines: HomeDeadline[] = comingUp.slice(0, 5).map(toDeadline);

  return (
    <HomeDashboard
      cashIn={cashIn}
      cashOut={cashOut}
      setAsideRate={DEFAULT_SET_ASIDE_RATE}
      invoices={invoices}
      deadlines={deadlines}
      overdue={overdue}
    />
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-lg bg-mint p-6 text-sm text-teal">
          Loading your books…
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
