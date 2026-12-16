import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { CustomerForm } from "@/components/customer-form";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Customers · Teddy K Books" };

async function CustomersContent() {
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
    .select("id, name, email, address")
    .eq("business_id", business.id)
    .order("name", { ascending: true });

  return (
    <div className="max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-semibold text-teal">
            Customers
          </h1>
          <p className="mt-1 text-[15px] text-ink-muted">
            The people you invoice. Their details appear on your invoices.
          </p>
        </div>
        <Link
          href="/invoices/new"
          className="rounded-lg bg-teal px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-dark"
        >
          New invoice
        </Link>
      </div>

      <section aria-labelledby="add-customer-heading" className="mt-6 rounded-lg bg-mint p-5">
        <h2 id="add-customer-heading" className="font-display text-xl font-semibold text-teal">
          Add a customer
        </h2>
        <CustomerForm />
      </section>

      <section aria-label="Your customers" className="mt-8">
        {(customers ?? []).length === 0 ? (
          <p className="text-sm text-ink-muted">No customers yet.</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {(customers ?? []).map((customer) => (
              <li key={customer.id} className="rounded-lg border border-line bg-white/40 p-5">
                <details>
                  <summary className="cursor-pointer text-lg font-semibold text-teal">
                    {customer.name}
                  </summary>
                  <div className="mt-2 text-sm text-ink-muted">
                    <p>{customer.email ?? "No email"}</p>
                    <p className="whitespace-pre-line">{customer.address ?? "No address"}</p>
                  </div>
                  <div className="mt-4 border-t border-line pt-4">
                    <h3 className="text-sm font-semibold text-teal">Edit customer</h3>
                    <CustomerForm customer={customer} />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default function CustomersPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-lg bg-mint p-6 text-sm text-teal">Loading customers…</div>
      }
    >
      <CustomersContent />
    </Suspense>
  );
}
