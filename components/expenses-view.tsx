"use client";

import { useCallback, useRef, useState } from "react";
import { categoryLabel } from "@/lib/expenses/categories";
import { formatDate, formatMoney } from "@/lib/format";
import { CameraIcon } from "./icons";
import { ReceiptCapturePanel } from "./receipt-capture-panel";

export type ExpenseRow = {
  id: string;
  date: string;
  vendor: string;
  category: string;
  amount: string;
  extractedByAi: boolean;
  sourceFile: string | null;
  linked: boolean;
};

export function ExpensesView({ expenses }: { expenses: ExpenseRow[] }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    buttonRef.current?.focus();
  }, []);

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-semibold text-teal">Expenses</h1>
          <p className="mt-1 text-[15px] text-ink-muted">
            Upload a receipt photo, review what the model extracted, then confirm.
          </p>
        </div>
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={open}
          className="inline-flex items-center gap-2 rounded-lg bg-teal px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-dark"
        >
          <CameraIcon className="h-5 w-5" />
          Capture receipt
        </button>
      </div>

      {expenses.length === 0 ? (
        <p className="mt-6 rounded-lg bg-mint p-6 text-sm text-teal">
          No expenses yet. Use “Capture receipt” to add your first one.
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr className="bg-mint text-left text-teal">
                {["Date", "Vendor", "Category", "Amount", "Source"].map((heading, index) => (
                  <th
                    key={heading}
                    scope="col"
                    className={`px-4 py-2.5 text-xs font-semibold uppercase tracking-wide ${
                      index === 3 ? "text-right" : ""
                    }`}
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {expenses.map((expense) => (
                <tr key={expense.id} className="border-b border-line">
                  <td className="px-4 py-3">{formatDate(expense.date)}</td>
                  <td className="px-4 py-3">
                    {expense.vendor}
                    {expense.linked && (
                      <span className="ml-2 rounded bg-mint px-2 py-0.5 text-xs text-teal">
                        Linked to another expense
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">{categoryLabel(expense.category)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatMoney(expense.amount)}
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-muted">
                    {expense.extractedByAi ? "Receipt AI" : "Entered"}
                    {expense.sourceFile ? ` · ${expense.sourceFile}` : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && <ReceiptCapturePanel onClose={close} />}
    </div>
  );
}
