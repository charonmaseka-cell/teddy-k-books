"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isValidIsoDate } from "@/lib/compliance/dates";
import {
  EXPENSE_CATEGORY_VALUES,
  type ExpenseCategoryValue,
} from "@/lib/expenses/categories";
import { centsToDecimalString, parseMoneyToCents } from "@/lib/invoices/money";
import { findFileDuplicate, findSimilarExpenses } from "@/lib/receipts/duplicates";
import { extractReceiptWithFireworks } from "@/lib/receipts/fireworks";
import { hashBytes } from "@/lib/receipts/hash";
import { createClient } from "@/lib/supabase/server";

const MAX_BYTES = 10 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export type DuplicateInfo = {
  id: string;
  vendor: string;
  date: string;
  amount: string;
};

export type ReceiptDraft = {
  fileName: string;
  fileHash: string;
  previewUrl: string | null;
  date: string;
  vendor: string;
  amount: string;
  category: ExpenseCategoryValue;
  fileDuplicate: DuplicateInfo | null;
  similar: DuplicateInfo[];
};

export type ExtractReceiptResult =
  | { ok: true; draft: ReceiptDraft }
  | { ok: false; error: string };

export type SaveExpenseResult =
  | { ok: true }
  | {
      ok: false;
      error?: string;
      needsChoice?: boolean;
      fileDuplicate?: DuplicateInfo | null;
      similar?: DuplicateInfo[];
    };

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function getOwnedBusiness(supabase: Supabase) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: business } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!business) redirect("/onboarding");

  return business;
}

interface StoredExpenseRow {
  id: string;
  vendor: string;
  date: string;
  amount: string | number;
  file_hash: string | null;
  confirmed: boolean;
}

async function loadExpenses(supabase: Supabase, businessId: string) {
  const { data } = await supabase
    .from("expenses")
    .select("id, vendor, date, amount, file_hash, confirmed")
    .eq("business_id", businessId);
  return (data ?? []) as StoredExpenseRow[];
}

function toDuplicateInfo(row: StoredExpenseRow): DuplicateInfo {
  return {
    id: row.id,
    vendor: row.vendor,
    date: row.date,
    amount: String(row.amount),
  };
}

function findDuplicates(
  rows: StoredExpenseRow[],
  input: { fileHash: string; vendor: string; date: string; amountCents: number },
) {
  const fileRow = findFileDuplicate(
    rows.filter((row) => row.confirmed),
    input.fileHash,
  );
  const similarRows = findSimilarExpenses(
    rows
      .filter((row) => row.confirmed)
      .map((row) => ({
        id: row.id,
        vendor: row.vendor,
        date: row.date,
        amountCents: parseMoneyToCents(String(row.amount)),
      })),
    { vendor: input.vendor, date: input.date, amountCents: input.amountCents },
  );
  const similar = similarRows
    .map((match) => rows.find((row) => row.id === match.id))
    .filter((row): row is StoredExpenseRow => Boolean(row))
    .map(toDuplicateInfo);
  return { fileDuplicate: fileRow ? toDuplicateInfo(fileRow) : null, similar };
}

/**
 * Step 1 — upload a receipt: hash the file, check for duplicates, ask the
 * Fireworks vision model to extract the fields. Nothing is saved here.
 */
export async function extractReceipt(formData: FormData): Promise<ExtractReceiptResult> {
  const supabase = await createClient();
  const business = await getOwnedBusiness(supabase);

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choose a receipt image to upload." };
  }
  if (file.size > MAX_BYTES) {
    return { ok: false, error: "That file is larger than 10 MB. Try a smaller photo." };
  }
  if (file.type === "application/pdf") {
    return {
      ok: false,
      error: "PDF receipts aren't supported yet — upload a photo or screenshot of the receipt.",
    };
  }
  if (!IMAGE_TYPES.includes(file.type)) {
    return { ok: false, error: "Upload a JPG, PNG, WEBP or GIF image of the receipt." };
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const fileHash = hashBytes(bytes);
  const base64 = Buffer.from(bytes).toString("base64");

  const rows = await loadExpenses(supabase, business.id);
  const fileRow = findFileDuplicate(
    rows.filter((row) => row.confirmed),
    fileHash,
  );

  let extraction;
  try {
    extraction = await extractReceiptWithFireworks({ base64, mimeType: file.type });
  } catch (error) {
    console.error("[extractReceipt]", error);
    const detail = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      error:
        process.env.NODE_ENV !== "production"
          ? `Receipt extraction failed. (dev: ${detail})`
          : "We couldn't read that receipt. Please try again or enter the details yourself.",
    };
  }

  // Similar-expense check on the extracted values (if usable).
  let similar: DuplicateInfo[] = [];
  if (extraction.vendor && extraction.date && extraction.amount) {
    similar = findDuplicates(rows, {
      fileHash,
      vendor: extraction.vendor,
      date: extraction.date,
      amountCents: parseMoneyToCents(extraction.amount),
    }).similar;
  }

  return {
    ok: true,
    draft: {
      fileName: file.name,
      fileHash,
      previewUrl: `data:${file.type};base64,${base64}`,
      date: extraction.date ?? "",
      vendor: extraction.vendor ?? "",
      amount: extraction.amount ?? "",
      category: extraction.category,
      fileDuplicate: fileRow ? toDuplicateInfo(fileRow) : null,
      similar,
    },
  };
}

/**
 * Step 2 — the owner has reviewed/corrected the fields and clicked Confirm.
 * Re-checks duplicates on the confirmed values; if any exist the owner must
 * choose "same expense, link them" or "different, keep both" first.
 */
export async function saveExpense(formData: FormData): Promise<SaveExpenseResult> {
  const supabase = await createClient();
  const business = await getOwnedBusiness(supabase);

  const date = String(formData.get("date") ?? "").trim();
  const vendor = String(formData.get("vendor") ?? "").trim();
  const amountRaw = String(formData.get("amount") ?? "").trim();
  const category = String(formData.get("category") ?? "");
  const fileName = String(formData.get("file_name") ?? "").trim() || null;
  const fileHash = String(formData.get("file_hash") ?? "").trim() || null;
  const extractedByAi = formData.get("extracted_by_ai") === "true";
  const choice = String(formData.get("duplicate_choice") ?? "");
  const linkToId = String(formData.get("link_to_id") ?? "");

  if (!isValidIsoDate(date)) return { ok: false, error: "Enter the receipt date." };
  if (!vendor) return { ok: false, error: "Enter the vendor." };
  if (vendor.length > 120) return { ok: false, error: "Keep the vendor name under 120 characters." };
  if (!(EXPENSE_CATEGORY_VALUES as readonly string[]).includes(category)) {
    return { ok: false, error: "Choose a category." };
  }

  let amountCents: number;
  try {
    amountCents = parseMoneyToCents(amountRaw);
  } catch {
    return { ok: false, error: "Enter an amount like 42.80." };
  }
  if (amountCents <= 0) return { ok: false, error: "The amount must be greater than zero." };

  const rows = await loadExpenses(supabase, business.id);
  const { fileDuplicate, similar } = findDuplicates(rows, {
    fileHash: fileHash ?? "",
    vendor,
    date,
    amountCents,
  });

  const hasDuplicates = Boolean(fileDuplicate) || similar.length > 0;

  if (hasDuplicates && choice !== "link" && choice !== "keep") {
    return {
      ok: false,
      needsChoice: true,
      fileDuplicate,
      similar,
      error:
        "This looks like a duplicate. Choose “Same expense, link them” or “Different, keep both”.",
    };
  }

  let linkedExpenseId: string | null = null;
  if (hasDuplicates && choice === "link") {
    const candidates = [fileDuplicate?.id, linkToId, ...similar.map((s) => s.id)].filter(
      (id): id is string => Boolean(id),
    );
    linkedExpenseId = candidates.find((id) => rows.some((row) => row.id === id)) ?? null;
    if (!linkedExpenseId) {
      return { ok: false, error: "Choose which existing expense to link to." };
    }
  }

  const { error } = await supabase.from("expenses").insert({
    business_id: business.id,
    date,
    vendor,
    amount: centsToDecimalString(amountCents),
    category: category as ExpenseCategoryValue,
    source_file: fileName,
    file_hash: fileHash,
    extracted_by_ai: extractedByAi,
    confirmed: true,
    linked_expense_id: linkedExpenseId,
  });

  if (error) {
    console.error("[saveExpense]", error);
    return {
      ok: false,
      error:
        process.env.NODE_ENV !== "production"
          ? `Couldn't save the expense. (dev: ${error.code} ${error.message})`
          : "Couldn't save the expense. Please try again.",
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/expenses");
  return { ok: true };
}
