import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { signOut } from "@/app/auth/actions";
import {
  LEGAL_STRUCTURE_LABELS,
  TAX_TREATMENT_LABELS,
  type LegalStructure,
  type TaxTreatment,
} from "@/lib/onboarding/profile";
import { US_STATES } from "@/lib/onboarding/states";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Dashboard · Teddy K Books" };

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
    .select("name, formation_state, operating_state, legal_structure, tax_treatment")
    .eq("owner_id", user.id)
    .maybeSingle();

  const stateName = (code: string | null) =>
    code ? (US_STATES.find((s) => s.code === code)?.name ?? code) : "—";

  return (
    <div className="w-full max-w-2xl">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <form action={signOut}>
          <button
            type="submit"
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50"
          >
            Sign out
          </button>
        </form>
      </div>

      <p className="mt-4 text-sm text-zinc-600">
        Signed in as <strong>{user.email}</strong>.
      </p>

      {business ? (
        <div className="mt-6 rounded-lg border border-zinc-200 p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
            Your business
          </p>
          <p className="mt-1 text-lg font-semibold">{business.name}</p>
          <p className="mt-1 text-sm text-zinc-600">
            Formed in {stateName(business.formation_state)} · operates in{" "}
            {stateName(business.operating_state)} ·{" "}
            {LEGAL_STRUCTURE_LABELS[business.legal_structure as LegalStructure]} ·
            taxed as {TAX_TREATMENT_LABELS[business.tax_treatment as TaxTreatment]}
          </p>
        </div>
      ) : (
        <div className="mt-6 rounded-lg border border-zinc-200 p-5">
          <p className="text-sm text-zinc-600">
            You haven&apos;t set up your business profile yet.
          </p>
          <Link
            href="/onboarding"
            className="mt-3 inline-block rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Set up your business
          </Link>
        </div>
      )}

      <p className="mt-6 text-sm text-zinc-600">
        Your deadline calendar and cash overview will appear here next.
      </p>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <main className="flex flex-1 flex-col items-center px-6 py-16">
      <Suspense fallback={<div className="h-40 w-full max-w-2xl" />}>
        <DashboardContent />
      </Suspense>
    </main>
  );
}
