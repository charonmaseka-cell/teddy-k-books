"use client";

import { useActionState } from "react";
import {
  saveInvoiceDetails,
  type SettingsFormState,
} from "@/app/(app)/settings/actions";

export function InvoiceDetailsForm({
  address,
  email,
  paymentInstructions,
}: {
  address: string | null;
  email: string | null;
  paymentInstructions: string | null;
}) {
  const [state, formAction, pending] = useActionState<SettingsFormState, FormData>(
    saveInvoiceDetails,
    { message: null, saved: false },
  );

  const inputClass =
    "w-full rounded-md border border-line bg-white px-3 py-2 text-sm outline-none focus:border-teal focus:ring-2 focus:ring-teal/20";

  return (
    <form action={formAction} className="mt-4 flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Business address
        <textarea
          name="address"
          rows={2}
          defaultValue={address ?? ""}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Business email (printed on invoices)
        <input
          name="email"
          type="email"
          defaultValue={email ?? ""}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Payment instructions
        <textarea
          name="payment_instructions"
          rows={3}
          placeholder="How customers should pay you."
          defaultValue={paymentInstructions ?? ""}
          className={inputClass}
        />
      </label>

      {state.message && (
        <p role="alert" className="text-sm text-red-700">
          {state.message}
        </p>
      )}
      {state.saved && !state.message && (
        <p role="status" className="text-sm text-teal">
          Saved.
        </p>
      )}

      <div>
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-teal px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-dark disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save invoice details"}
        </button>
      </div>
    </form>
  );
}
