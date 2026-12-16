"use client";

import { useActionState } from "react";
import { recordPayment, type PaymentFormState } from "@/app/(app)/invoices/actions";
import { formatMoney, todayIso } from "@/lib/format";

export function PaymentForm({
  invoiceId,
  balanceCents,
}: {
  invoiceId: string;
  balanceCents: number;
}) {
  const [state, formAction, pending] = useActionState<PaymentFormState, FormData>(
    recordPayment,
    { message: null },
  );

  const inputClass =
    "w-full rounded-md border border-line bg-white px-3 py-2 text-sm outline-none focus:border-teal focus:ring-2 focus:ring-teal/20";

  return (
    <form action={formAction} className="mt-4 grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="invoice_id" value={invoiceId} />
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Payment date
        <input
          type="date"
          name="date"
          required
          defaultValue={todayIso()}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Amount (USD)
        <input
          name="amount"
          required
          inputMode="decimal"
          defaultValue={(balanceCents / 100).toFixed(2)}
          className={inputClass}
        />
      </label>
      {state.message && (
        <p role="alert" className="text-sm text-red-700 sm:col-span-2">
          {state.message}
        </p>
      )}
      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={pending || balanceCents === 0}
          className="rounded-md bg-teal px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-dark disabled:opacity-60"
        >
          {pending ? "Recording…" : "Record payment"}
        </button>
        <p className="mt-2 text-xs text-ink-muted">
          Balance due: {formatMoney(balanceCents / 100)}. Partial payments keep
          the balance open; full payment marks the invoice Paid.
        </p>
      </div>
    </form>
  );
}
