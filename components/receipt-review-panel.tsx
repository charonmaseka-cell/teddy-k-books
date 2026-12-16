"use client";

import { useEffect, useRef } from "react";
import { EXPENSE_CATEGORIES } from "@/lib/expenses/categories";
import { CloseIcon } from "./icons";

/**
 * Receipt review slide-over — placeholder state.
 * Opens from "Capture receipt", closes with X, Cancel, Escape or the backdrop.
 * Receipt capture/AI extraction is the next build step (BRIEF 4.4); nothing is
 * saved unconfirmed.
 */
export function ReceiptReviewPanel({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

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
  }, [open, onClose]);

  if (!open) return null;

  const inputClass =
    "w-full rounded-md border border-line bg-white px-3 py-2 text-sm disabled:bg-cream disabled:text-ink-muted";

  return (
    <div className="fixed inset-0 z-40">
      <div
        className="absolute inset-0 bg-teal/40"
        onClick={onClose}
        aria-hidden
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-review-heading"
        className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-line bg-cream shadow-2xl"
      >
        <div className="flex flex-col gap-5 p-6">
          <div className="flex items-start justify-between gap-3">
            <h2
              id="receipt-review-heading"
              className="font-display text-2xl font-semibold text-teal"
            >
              Review receipt
            </h2>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close receipt review"
              className="rounded p-1 text-ink-muted hover:bg-mint hover:text-teal"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>

          <span className="self-start rounded bg-amber-soft px-2.5 py-1 text-xs font-medium text-ink">
            Coming next: receipt capture
          </span>

          <div className="rounded-lg border border-dashed border-teal/30 bg-mint p-6 text-center text-sm text-teal">
            No receipt uploaded yet.
            <p className="mt-1 text-xs text-teal/80">
              Upload a receipt photo here and we&apos;ll extract the date,
              vendor, amount and category for you to review.
            </p>
          </div>

          <div className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Date
              <input
                type="text"
                placeholder="MM/DD/YYYY"
                disabled
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Vendor
              <input
                type="text"
                placeholder="Vendor name"
                disabled
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Amount
              <input type="text" placeholder="$0.00" disabled className={inputClass} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Category
              <select disabled className={inputClass}>
                <option>Choose a category</option>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <p className="text-sm text-ink-muted">
            You&apos;ll review and correct every field before saving. Nothing is
            saved unconfirmed.
          </p>

          <button
            type="button"
            disabled
            className="rounded-md bg-teal px-4 py-2.5 text-sm font-medium text-white opacity-50"
          >
            Confirm expense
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
