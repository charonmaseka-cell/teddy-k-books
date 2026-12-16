"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { createInvoice, type InvoiceFormState } from "@/app/(app)/invoices/actions";
import { formatMoney, todayIso } from "@/lib/format";
import { lineTotalCents } from "@/lib/invoices/money";
import { PlusIcon } from "./icons";

type Customer = { id: string; name: string };

type LineState = { description: string; quantity: string; unitPrice: string };

const emptyLine: LineState = { description: "", quantity: "1", unitPrice: "" };

export function InvoiceForm({ customers }: { customers: Customer[] }) {
  const [state, formAction, pending] = useActionState<InvoiceFormState, FormData>(
    createInvoice,
    { message: null },
  );
  const [lines, setLines] = useState<LineState[]>([{ ...emptyLine }]);

  const inputClass =
    "w-full rounded-md border border-line bg-white px-3 py-2 text-sm outline-none focus:border-teal focus:ring-2 focus:ring-teal/20";

  function updateLine(index: number, key: keyof LineState, value: string) {
    setLines((current) =>
      current.map((line, i) => (i === index ? { ...line, [key]: value } : line)),
    );
  }

  // Preview only — the server recalculates all totals before saving.
  const previewCents = lines.reduce((sum, line) => {
    try {
      return sum + lineTotalCents(line.quantity || "0", line.unitPrice || "0");
    } catch {
      return sum;
    }
  }, 0);

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Customer
          <select name="customer_id" required className={inputClass} defaultValue="">
            <option value="">Choose a customer</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Issue date
          <input
            type="date"
            name="issue_date"
            required
            defaultValue={todayIso()}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Due date
          <input type="date" name="due_date" required className={inputClass} />
        </label>
      </div>

      <section aria-labelledby="lines-heading">
        <h2 id="lines-heading" className="font-display text-xl font-semibold text-teal">
          Line items
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead>
              <tr className="bg-mint text-left text-teal">
                <th scope="col" className="px-3 py-2 text-xs font-semibold uppercase tracking-wide">
                  Description
                </th>
                <th scope="col" className="w-24 px-3 py-2 text-xs font-semibold uppercase tracking-wide">
                  Qty
                </th>
                <th scope="col" className="w-32 px-3 py-2 text-xs font-semibold uppercase tracking-wide">
                  Unit price
                </th>
                <th scope="col" className="w-28 px-3 py-2 text-right text-xs font-semibold uppercase tracking-wide">
                  Amount
                </th>
                <th scope="col" className="w-16 px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {lines.map((line, index) => {
                let amount = "—";
                try {
                  amount = formatMoney(
                    lineTotalCents(line.quantity || "0", line.unitPrice || "0") / 100,
                  );
                } catch {
                  amount = "—";
                }
                return (
                  <tr key={index} className="border-b border-line">
                    <td className="px-3 py-2">
                      <input
                        name="description"
                        aria-label={`Line ${index + 1} description`}
                        required
                        value={line.description}
                        onChange={(e) => updateLine(index, "description", e.target.value)}
                        className={inputClass}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        name="quantity"
                        aria-label={`Line ${index + 1} quantity`}
                        required
                        inputMode="decimal"
                        value={line.quantity}
                        onChange={(e) => updateLine(index, "quantity", e.target.value)}
                        className={inputClass}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        name="unit_price"
                        aria-label={`Line ${index + 1} unit price in USD`}
                        required
                        inputMode="decimal"
                        placeholder="0.00"
                        value={line.unitPrice}
                        onChange={(e) => updateLine(index, "unitPrice", e.target.value)}
                        className={inputClass}
                      />
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{amount}</td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setLines((current) => current.filter((_, i) => i !== index))
                        }
                        disabled={lines.length === 1}
                        className="rounded px-2 py-1 text-xs text-ink-muted hover:bg-mint disabled:opacity-40"
                        aria-label={`Remove line ${index + 1}`}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <button
          type="button"
          onClick={() => setLines((current) => [...current, { ...emptyLine }])}
          className="mt-3 inline-flex items-center gap-2 rounded-md border border-teal px-3 py-2 text-sm font-medium text-teal hover:bg-mint"
        >
          <PlusIcon className="h-4 w-4" />
          Add line
        </button>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-mint px-5 py-4">
        <p className="text-sm font-medium text-teal">Subtotal and total</p>
        <p className="font-display text-2xl font-semibold text-teal tabular-nums">
          {formatMoney(previewCents / 100)}
        </p>
      </div>

      {state.message && (
        <p role="alert" className="text-sm text-red-700">
          {state.message}
        </p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending || customers.length === 0}
          className="rounded-md bg-teal px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-dark disabled:opacity-60"
        >
          {pending ? "Creating…" : "Create invoice (draft)"}
        </button>
        <Link href="/invoices" className="text-sm font-medium text-teal hover:underline">
          Cancel
        </Link>
      </div>
    </form>
  );
}
