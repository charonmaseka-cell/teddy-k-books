import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PayStatementForm } from "@/components/pay-statement-form";
import { payStatementEmailEnabled, payStatementsEnabled } from "@/lib/features";
import { PAYROLL_DISCLAIMER } from "@/lib/payroll/statement";

export const metadata = { title: "New pay statement · Teddy K Books" };

/**
 * The feature flags are read per request after `connection()`, so a build made
 * with the flag off cannot bake a static 404 for this page.
 */
async function NewPayStatementContent() {
  await connection();
  if (!payStatementsEnabled()) notFound();
  const showEmail = payStatementEmailEnabled();
  return (
    <div className="max-w-3xl">
      <Link href="/pay-statements" className="text-sm font-medium text-teal hover:underline">
        ← Pay statements
      </Link>
      <h1 className="mt-3 font-display text-4xl font-semibold text-teal">New pay statement</h1>
      <p className="mt-1 text-[15px] text-ink-muted">
        Enter the payroll figures exactly as supplied by your payroll provider or employer records.
        Net pay = gross earnings − employee deductions. The statement is saved as a draft you can
        review and download as a PDF.
      </p>
      <p className="mt-2 rounded-md bg-amber-soft/60 p-3 text-sm text-ink">{PAYROLL_DISCLAIMER}</p>
      <PayStatementForm showEmail={showEmail} />
    </div>
  );
}

export default function NewPayStatementPage() {
  return (
    <Suspense
      fallback={<div className="rounded-lg bg-mint p-6 text-sm text-teal">Loading new pay statement…</div>}
    >
      <NewPayStatementContent />
    </Suspense>
  );
}
