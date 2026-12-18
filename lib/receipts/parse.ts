/**
 * Turns the vision model's reply into clean receipt fields.
 * Pure functions — unit tested. Amounts come out as decimal strings ("42.80"),
 * dates as ISO (YYYY-MM-DD); category is always one of the brief's 12 values.
 */
import {
  EXPENSE_CATEGORY_VALUES,
  type ExpenseCategoryValue,
} from "@/lib/expenses/categories";
import { isValidIsoDate } from "@/lib/compliance/dates";

export interface ReceiptExtraction {
  date: string | null;
  vendor: string | null;
  amount: string | null;
  currency: string | null;
  category: ExpenseCategoryValue;
}

/** Accepts "USD", "$", "us dollars", "EUR" → ISO code ("USD", "EUR"); null if absent. */
export function normalizeCurrency(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const value = input.trim();
  if (!value) return null;
  if (/^(\$|usd|us\$|us dollars?|dollars?)$/i.test(value)) return "USD";
  if (/^[A-Za-z]{3}$/.test(value)) return value.toUpperCase();
  return null;
}

/** Pull the first JSON object out of a model reply (handles code fences and prose). */
export function extractJsonObject(text: string): Record<string, unknown> | null {
  const cleaned = text.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed: unknown = JSON.parse(cleaned.slice(start, end + 1));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // fall through
  }
  return null;
}

/** Accepts YYYY-MM-DD, YYYY/MM/DD, MM/DD/YYYY, M/D/YYYY → YYYY-MM-DD. */
export function normalizeDate(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const value = input.trim();
  let y: number, m: number, d: number;

  let match = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(value);
  if (match) {
    [, y, m, d] = match.map(Number);
  } else {
    match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);
    if (!match) return null;
    m = Number(match[1]);
    d = Number(match[2]);
    y = Number(match[3]);
  }

  const iso = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return isValidIsoDate(iso) ? iso : null;
}

/** Accepts 42.8, "$42.80", "1,234.56" → "42.80" / "1234.56". Null if unusable. */
export function normalizeAmount(input: unknown): string | null {
  if (input === null || input === undefined) return null;
  const raw = String(input)
    .trim()
    .replace(/^[$\s]+/, "")
    .replace(/,/g, "")
    .replace(/^USD\s*/i, "");
  if (!/^\d+(\.\d+)?$/.test(raw)) return null;
  const [whole, fraction = ""] = raw.split(".");
  const cents = Number((fraction + "00").slice(0, 2));
  const rounded =
    fraction.length > 2 && Number(fraction[2]) >= 5 ? cents + 1 : cents;
  const total = Number(whole) * 100 + rounded;
  if (!Number.isFinite(total) || total <= 0) return null;
  return `${Math.floor(total / 100)}.${String(total % 100).padStart(2, "0")}`;
}

const CATEGORY_ALIASES: Record<string, ExpenseCategoryValue> = {
  advertising: "advertising",
  marketing: "advertising",
  "car and truck": "car_truck",
  car: "car_truck",
  truck: "car_truck",
  vehicle: "car_truck",
  fuel: "car_truck",
  "contract labor": "contract_labor",
  contractors: "contract_labor",
  "contractor labor": "contract_labor",
  insurance: "insurance",
  "legal and professional": "legal_professional",
  legal: "legal_professional",
  professional: "legal_professional",
  "professional services": "legal_professional",
  office: "office",
  "office supplies": "office",
  rent: "rent",
  supplies: "supplies",
  "supplies and materials": "supplies",
  travel: "travel",
  meals: "meals",
  "meals and entertainment": "meals",
  food: "meals",
  restaurant: "meals",
  utilities: "utilities",
  other: "other",
};

export function normalizeCategory(input: unknown): ExpenseCategoryValue {
  if (typeof input !== "string") return "other";
  const key = input.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  if ((EXPENSE_CATEGORY_VALUES as readonly string[]).includes(key)) {
    return key as ExpenseCategoryValue;
  }
  if ((EXPENSE_CATEGORY_VALUES as readonly string[]).includes(key.replace(/ /g, "_"))) {
    return key.replace(/ /g, "_") as ExpenseCategoryValue;
  }
  return CATEGORY_ALIASES[key] ?? "other";
}

export function parseReceiptExtraction(reply: string): ReceiptExtraction {
  const json = extractJsonObject(reply) ?? {};
  const vendorRaw = typeof json.vendor === "string" ? json.vendor.trim() : "";
  return {
    date: normalizeDate(json.date),
    vendor: vendorRaw ? vendorRaw.slice(0, 120) : null,
    amount: normalizeAmount(json.amount),
    currency: normalizeCurrency(json.currency),
    category: normalizeCategory(json.category),
  };
}
