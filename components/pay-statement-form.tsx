"use client";

import { useActionState } from "react";
import { createPayStatement, type PayStatementFormState } from "@/app/(app)/pay-statements/actions";

const inputClass =
  "w-full rounded-md border border-line bg-white px-3 py-2 text-sm outline-none focus:border-teal focus:ring-2 focus:ring-teal/20";

export function PayStatementForm({ showEmail = false }: { showEmail?: boolean }) {
  const [state, formAction, pending] = useActionState<PayStatementFormState, FormData>(
    createPayStatement,
    null,
  );

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-5">
      <fieldset className="rounded-lg bg-mint p-5">
        <legend className="px-1 font-display text-lg font-semibold text-teal">Employee</legend>
        <div className="mt-2 grid gap-4 sm:grid-cols-3">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Employee name
            <input name="employee_name" required className={inputClass} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Employee reference
            <input name="employee_ref" required placeholder="e.g. DEMO-001" className={inputClass} />
          </label>
          {showEmail && (
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Employee email (optional, for sending)
              <input name="employee_email" type="email" className={inputClass} />
            </label>
          )}
        </div>
      </fieldset>

      <fieldset className="rounded-lg bg-mint p-5">
        <legend className="px-1 font-display text-lg font-semibold text-teal">Pay period</legend>
        <div className="mt-2 grid gap-4 sm:grid-cols-3">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Period start
            <input name="pay_period_start" type="date" required className={inputClass} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Period end
            <input name="pay_period_end" type="date" required className={inputClass} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Payment date
            <input name="payment_date" type="date" required className={inputClass} />
          </label>
        </div>
      </fieldset>

      <fieldset className="rounded-lg bg-mint p-5">
        <legend className="px-1 font-display text-lg font-semibold text-teal">Gross earnings</legend>
        <div className="mt-2 grid gap-4 sm:grid-cols-3">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Gross earnings (USD)
            <input name="gross" inputMode="decimal" required placeholder="2000.00" className={inputClass} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Hours (optional)
            <input name="hours" inputMode="decimal" placeholder="80" className={inputClass} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Hourly rate (optional, USD)
            <input name="hourly_rate" inputMode="decimal" placeholder="25.00" className={inputClass} />
          </label>
        </div>
        <label className="mt-4 flex flex-col gap-1.5 text-sm font-medium">
          Earnings breakdown (optional — one per line as <span className="font-mono">Label | Amount</span>; must add up to gross)
          <textarea
            name="earnings_text"
            rows={3}
            placeholder={"Regular pay | 2000.00"}
            className={inputClass}
          />
        </label>
      </fieldset>

      <fieldset className="rounded-lg bg-mint p-5">
        <legend className="px-1 font-display text-lg font-semibold text-teal">Employee deductions</legend>
        <label className="mt-2 flex flex-col gap-1.5 text-sm font-medium">
          Deductions (one per line as <span className="font-mono">Label | Amount</span>). Leave blank only if there are none.
          <textarea
            name="deductions_text"
            rows={4}
            placeholder={"Demo deduction | 300.00"}
            className={inputClass}
          />
        </label>
        <label className="mt-3 flex items-start gap-2 text-sm font-medium">
          <input type="checkbox" name="deductions_complete" className="mt-0.5 accent-teal" />
          <span>
            I confirm this deduction list is complete for this pay period. Missing deductions are
            not treated as zero.
          </span>
        </label>
      </fieldset>

      <fieldset className="rounded-lg bg-mint p-5">
        <legend className="px-1 font-display text-lg font-semibold text-teal">
          Year to date (optional)
        </legend>
        <p className="text-xs text-ink-muted">
          Only fill these in from figures you supply or your own records. Leave all three blank if
          not available.
        </p>
        <div className="mt-2 grid gap-4 sm:grid-cols-3">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            YTD gross (USD)
            <input name="ytd_gross" inputMode="decimal" className={inputClass} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            YTD deductions (USD)
            <input name="ytd_deductions" inputMode="decimal" className={inputClass} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            YTD net (USD)
            <input name="ytd_net" inputMode="decimal" className={inputClass} />
          </label>
        </div>
      </fieldset>

      {state?.errors && (
        <div role="alert" className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-800">
          <ul className="list-inside list-disc">
            {state.errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-teal px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-dark disabled:opacity-50"
        >
          {pending ? "Saving…" : "Save draft pay statement"}
        </button>
      </div>
    </form>
  );
}
