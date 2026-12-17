/** Expense categories from BRIEF 4.4 (labels for the UI; values match the DB enum). */
export const EXPENSE_CATEGORIES = [
  { value: "advertising", label: "Advertising" },
  { value: "car_truck", label: "Car and truck" },
  { value: "contract_labor", label: "Contract labor" },
  { value: "insurance", label: "Insurance" },
  { value: "legal_professional", label: "Legal and professional" },
  { value: "office", label: "Office" },
  { value: "rent", label: "Rent" },
  { value: "supplies", label: "Supplies" },
  { value: "travel", label: "Travel" },
  { value: "meals", label: "Meals" },
  { value: "utilities", label: "Utilities" },
  { value: "other", label: "Other" },
] as const;

export type ExpenseCategoryValue = (typeof EXPENSE_CATEGORIES)[number]["value"];

export const EXPENSE_CATEGORY_VALUES: readonly ExpenseCategoryValue[] =
  EXPENSE_CATEGORIES.map((c) => c.value);

export function categoryLabel(value: string): string {
  return EXPENSE_CATEGORIES.find((c) => c.value === value)?.label ?? "Other";
}
