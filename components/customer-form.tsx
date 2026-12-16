"use client";

import { useActionState } from "react";
import { saveCustomer, type CustomerFormState } from "@/app/(app)/customers/actions";

export function CustomerForm({
  customer,
}: {
  customer?: { id: string; name: string; email: string | null; address: string | null };
}) {
  const [state, formAction, pending] = useActionState<CustomerFormState, FormData>(
    saveCustomer,
    { message: null },
  );

  const inputClass =
    "w-full rounded-md border border-line bg-white px-3 py-2 text-sm outline-none focus:border-teal focus:ring-2 focus:ring-teal/20";

  return (
    <form action={formAction} className="mt-4 grid gap-4 sm:grid-cols-2">
      {customer && <input type="hidden" name="id" value={customer.id} />}
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Name
        <input
          name="name"
          required
          defaultValue={customer?.name ?? ""}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        Email (optional)
        <input
          name="email"
          type="email"
          defaultValue={customer?.email ?? ""}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">
        Address (optional)
        <textarea
          name="address"
          rows={2}
          defaultValue={customer?.address ?? ""}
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
          disabled={pending}
          className="rounded-md bg-teal px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-dark disabled:opacity-60"
        >
          {pending ? "Saving…" : customer ? "Save customer" : "Add customer"}
        </button>
      </div>
    </form>
  );
}
