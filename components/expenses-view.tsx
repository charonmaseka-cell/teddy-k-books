"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { deleteExpense } from "@/app/(app)/expenses/actions";
import { categoryLabel } from "@/lib/expenses/categories";
import { formatDate, formatMoney } from "@/lib/format";
import { ExpenseEditPanel } from "./expense-edit-panel";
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
  receiptPath: string | null;
};

export function ExpensesView({ expenses }: { expenses: ExpenseRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const [editing, setEditing] = useState<ExpenseRow | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<{ id: string; message: string } | null>(null);

  const close = useCallback(() => {
    setOpen(false);
    buttonRef.current?.focus();
  }, []);

  const closeEdit = useCallback(() => setEditing(null), []);

  async function handleDelete(id: string) {
    setDeleteError(null);
    setDeletingId(id);
    const formData = new FormData();
    formData.set("id", id);
    try {
      const result = await deleteExpense(formData);
      if (!result.ok) {
        setDeleteError({ id, message: result.error });
        setDeletingId(null);
        return;
      }
      setConfirmingId(null);
      setDeletingId(null);
      router.refresh();
    } catch (err) {
      console.error(err);
      setDeleteError({ id, message: "Something went wrong while deleting. Please try again." });
      setDeletingId(null);
    }
  }

  return (
    <div className="max-w-5xl">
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
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className="bg-mint text-left text-teal">
                {["Date", "Vendor", "Category", "Amount", "Source", "Actions"].map(
                  (heading, index) => (
                    <th
                      key={heading}
                      scope="col"
                      className={`px-4 py-2.5 text-xs font-semibold uppercase tracking-wide ${
                        index === 3 ? "text-right" : ""
                      }`}
                    >
                      {heading}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {expenses.map((expense) => {
                const confirming = confirmingId === expense.id;
                const deleting = deletingId === expense.id;
                const label = `${expense.vendor}, ${formatDate(expense.date)}, ${formatMoney(expense.amount)}`;
                return (
                  <tr key={expense.id} className="border-b border-line align-top">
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
                      {expense.receiptPath && (
                        <>
                          {" · "}
                          <a
                            href={`/expenses/${expense.id}/receipt`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-teal underline underline-offset-2 hover:text-teal-dark"
                          >
                            View receipt
                          </a>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {confirming ? (
                        <div
                          role="group"
                          aria-label={`Confirm deleting ${label}`}
                          className="flex flex-wrap items-center gap-2"
                        >
                          <span className="text-xs font-medium text-red-800">Delete this expense?</span>
                          <button
                            type="button"
                            onClick={() => void handleDelete(expense.id)}
                            disabled={deleting}
                            className="rounded-md bg-red-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50"
                          >
                            {deleting ? "Deleting…" : "Yes, delete"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmingId(null);
                              setDeleteError(null);
                            }}
                            disabled={deleting}
                            className="rounded-md border border-teal px-2.5 py-1.5 text-xs font-medium text-teal hover:bg-mint disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setConfirmingId(null);
                              setEditing(expense);
                            }}
                            aria-label={`Edit ${label}`}
                            className="rounded-md border border-teal px-2.5 py-1.5 text-xs font-medium text-teal hover:bg-mint"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setConfirmingId(expense.id);
                            }}
                            aria-label={`Delete ${label}`}
                            className="rounded-md border border-red-300 px-2.5 py-1.5 text-xs font-medium text-red-800 hover:bg-red-50"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                      {deleteError?.id === expense.id && (
                        <p role="alert" className="mt-1.5 text-xs text-red-700">
                          {deleteError.message}
                        </p>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {open && <ReceiptCapturePanel onClose={close} />}
      {editing && (
        <ExpenseEditPanel
          key={editing.id}
          expense={{
            id: editing.id,
            date: editing.date,
            vendor: editing.vendor,
            amount: editing.amount,
            category: editing.category,
          }}
          onClose={closeEdit}
        />
      )}
    </div>
  );
}
