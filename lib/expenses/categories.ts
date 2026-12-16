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
