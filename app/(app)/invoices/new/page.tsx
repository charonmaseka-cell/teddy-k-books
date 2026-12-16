import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { InvoiceForm } from "@/components/invoice-form";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "New invoice · Teddy K Books" };

async function NewInvoiceContent() {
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

  const { data: customers } = await supabase
    .from("customers")
    .select("id, name")
    .eq("business_id", business.id)
    .order("name", { ascending: true });

  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-4xl font-semibold text-teal">New invoice</h1>
      <p className="mt-1 text-[15px] text-ink-muted">
        Created as a draft. Mark it sent when you send the PDF, then record
        payments as they arrive.
      </p>

      {(customers ?? []).length === 0 ? (
        <p className="mt-6 rounded-lg bg-mint p-6 text-sm text-teal">
          Add a customer first —{" "}
          <Link href="/customers" className="font-medium underline">
            manage customers
          </Link>
          .
        </p>
      ) : (
        <div className="mt-6">
          <InvoiceForm customers={customers ?? []} />
        </div>
      )}
    </div>
  );
}

export default function NewInvoicePage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-lg bg-mint p-6 text-sm text-teal">Loading…</div>
      }
    >
      <NewInvoiceContent />
    </Suspense>
  );
}
