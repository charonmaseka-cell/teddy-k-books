"use client";

import { EXPENSE_CATEGORIES } from "@/lib/expenses/categories";
import { CloseIcon } from "./icons";

/**
 * Receipt review side panel — placeholder state.
 * Receipt capture/AI extraction is the next build step (BRIEF 4.4). The review
 * step is the design's core moment, so the panel is shown with disabled fields
 * until it is wired up. Nothing is saved unconfirmed.
 */
export function ReceiptReviewPanel({ onClose }: { onClose: () => void }) {
  const inputClass =
    "w-full rounded-md border border-line bg-white px-3 py-2 text-sm disabled:bg-cream disabled:text-ink-muted";

  return (
    <aside
      aria-label="Review receipt"
      className="w-full border-t border-line bg-cream lg:w-80 lg:border-l lg:border-t-0"
    >
      <div className="flex flex-col gap-5 p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold text-teal">
            Review receipt
          </h2>
          <button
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
            Upload a receipt photo here and we&apos;ll extract the date, vendor,
            amount and category for you to review.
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
            <input type="text" placeholder="Vendor name" disabled className={inputClass} />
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
  );
}
