import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ExpensesView, type ExpenseRow } from "@/components/expenses-view";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Expenses · Teddy K Books" };

async function ExpensesContent() {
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

  const { data: expenses } = await supabase
    .from("expenses")
    .select("id, date, vendor, category, amount, extracted_by_ai, source_file, linked_expense_id")
    .eq("business_id", business.id)
    .eq("confirmed", true)
    .order("date", { ascending: false });

  const rows: ExpenseRow[] = (expenses ?? []).map((row) => ({
    id: row.id as string,
    date: row.date as string,
    vendor: row.vendor as string,
    category: row.category as string,
    amount: String(row.amount),
    extractedByAi: Boolean(row.extracted_by_ai),
    sourceFile: (row.source_file as string | null) ?? null,
    linked: Boolean(row.linked_expense_id),
  }));

  return <ExpensesView expenses={rows} />;
}

export default function ExpensesPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-lg bg-mint p-6 text-sm text-teal">Loading expenses…</div>
      }
    >
      <ExpensesContent />
    </Suspense>
  );
}
