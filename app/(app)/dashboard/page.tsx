import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import {
  DEFAULT_SET_ASIDE_RATE,
  HomeDashboard,
  type HomeDeadline,
  type HomeInvoice,
} from "@/components/home-dashboard";
import { generateObligations } from "@/lib/compliance/engine";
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

  const [invoicesResult, paymentsResult, expensesResult] = await Promise.all([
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
    supabase
      .from("expenses")
      .select("amount")
      .eq("business_id", business.id)
      .eq("confirmed", true),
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
  const cashOut = (expensesResult.data ?? []).reduce(
    (sum, row) => sum + Number(row.amount ?? 0),
    0,
  );

  const obligations = generateObligations(business, todayIso());
  const deadlines: HomeDeadline[] = obligations
    .filter((o) => !o.unresolved && o.dueDate && o.status !== "done")
    .slice(0, 5)
    .map((o) => ({
      id: o.id,
      title: o.title,
      dueDate: o.dueDate as string,
      sourceUrl: o.sourceUrl,
      lastChecked: o.lastChecked,
      tags: o.tags,
      notes: o.notes,
    }));

  return (
    <HomeDashboard
      cashIn={cashIn}
      cashOut={cashOut}
      setAsideRate={DEFAULT_SET_ASIDE_RATE}
      invoices={invoices}
      deadlines={deadlines}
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
