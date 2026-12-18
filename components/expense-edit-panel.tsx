"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { updateExpense } from "@/app/(app)/expenses/actions";
import { EXPENSE_CATEGORIES } from "@/lib/expenses/categories";
import { CloseIcon } from "./icons";

export type EditableExpense = {
  id: string;
  date: string;
  vendor: string;
  amount: string;
  category: string;
};

/** Slide-over for editing a saved expense. Mounted fresh each time it opens. */
export function ExpenseEditPanel({
  expense,
  onClose,
}: {
  expense: EditableExpense;
  onClose: () => void;
}) {
  const router = useRouter();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [fields, setFields] = useState({
    date: expense.date,
    vendor: expense.vendor,
    amount: expense.amount,
    category: expense.category,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const inputClass =
    "w-full rounded-md border border-line bg-white px-3 py-2 text-sm outline-none focus:border-teal focus:ring-2 focus:ring-teal/20";

  async function handleSave() {
    setError(null);
    setSaving(true);
    const formData = new FormData();
    formData.set("id", expense.id);
    formData.set("date", fields.date);
    formData.set("vendor", fields.vendor);
    formData.set("amount", fields.amount);
    formData.set("category", fields.category);
    try {
      const result = await updateExpense(formData);
      if (!result.ok) {
        setError(result.error);
        setSaving(false);
        return;
      }
      router.refresh();
      onClose();
    } catch (err) {
      console.error(err);
      setError("Something went wrong while saving. Please try again.");
      setSaving(false);
    }
  }

  const canSave = Boolean(
    fields.date && fields.vendor.trim() && fields.amount.trim() && fields.category,
  );

  return (
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-teal/40" onClick={onClose} aria-hidden />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="expense-edit-heading"
        className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-line bg-cream shadow-2xl"
      >
        <div className="flex flex-col gap-5 p-6">
          <div className="flex items-start justify-between gap-3">
            <h2 id="expense-edit-heading" className="font-display text-2xl font-semibold text-teal">
              Edit expense
            </h2>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close edit expense"
              className="rounded p-1 text-ink-muted hover:bg-mint hover:text-teal"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>

          <div className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Date
              <input
                type="date"
                value={fields.date}
                onChange={(e) => setFields((f) => ({ ...f, date: e.target.value }))}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Vendor
              <input
                type="text"
                value={fields.vendor}
                onChange={(e) => setFields((f) => ({ ...f, vendor: e.target.value }))}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Amount (USD)
              <input
                type="text"
                inputMode="decimal"
                value={fields.amount}
                onChange={(e) => setFields((f) => ({ ...f, amount: e.target.value }))}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Category
              <select
                value={fields.category}
                onChange={(e) => setFields((f) => ({ ...f, category: e.target.value }))}
                className={inputClass}
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={!canSave || saving}
            className="rounded-md bg-teal px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-teal px-4 py-2.5 text-sm font-medium text-teal hover:bg-mint"
          >
            Cancel
          </button>
        </div>
      </aside>
    </div>
  );
}
