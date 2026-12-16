import { EXPENSE_CATEGORIES } from "@/lib/expenses/categories";

export const metadata = { title: "Expenses · Teddy K Books" };

/** Placeholder state: receipt AI extraction, review and duplicate checks come next. */
export default function ExpensesPage() {
  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-4xl font-semibold text-teal">Expenses</h1>
      <p className="mt-1 text-[15px] text-ink-muted">
        Upload a receipt photo, review what the model extracted, then confirm.
      </p>
      <div className="mt-6 rounded-lg bg-mint p-6">
        <p className="text-sm text-teal">
          Not built yet — receipt capture is the next step. Every field will be
          editable before saving, and nothing is saved unconfirmed. Duplicate
          receipts and look-alike expenses will trigger a warning.
        </p>
        <h2 className="mt-4 font-display text-lg font-semibold text-teal">
          Categories
        </h2>
        <ul className="mt-2 flex flex-wrap gap-2">
          {EXPENSE_CATEGORIES.map((category) => (
            <li
              key={category.value}
              className="rounded bg-white/70 px-2.5 py-1 text-xs font-medium text-teal"
            >
              {category.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
