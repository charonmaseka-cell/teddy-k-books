"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  extractReceipt,
  saveExpense,
  type DuplicateInfo,
  type ReceiptDraft,
} from "@/app/(app)/expenses/actions";
import { EXPENSE_CATEGORIES } from "@/lib/expenses/categories";
import { formatDate, formatMoney } from "@/lib/format";
import { prepareReceiptFile } from "@/lib/receipts/compress-client";
import {
  MAX_ORIGINAL_RECEIPT_BYTES,
  MAX_RECEIPT_BYTES,
  RECEIPT_UPLOAD_HINT,
  formatMegabytes,
} from "@/lib/receipts/image-limits";
import { CloseIcon } from "./icons";

type Phase = "choose" | "extracting" | "review" | "saving" | "saved";

/**
 * Receipt capture slide-over (BRIEF 4.4).
 * Upload → the vision model extracts date, vendor, amount and category →
 * the owner reviews and corrects every field → confirms. Nothing is saved
 * before Confirm, and duplicates require an explicit choice.
 */
export function ReceiptCapturePanel({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const [phase, setPhase] = useState<Phase>("choose");
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ReceiptDraft | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptWarning, setReceiptWarning] = useState<string | null>(null);
  const [fields, setFields] = useState({
    date: "",
    vendor: "",
    amount: "",
    category: "other",
  });
  const [fileDuplicate, setFileDuplicate] = useState<DuplicateInfo | null>(null);
  const [similar, setSimilar] = useState<DuplicateInfo[]>([]);
  const [choice, setChoice] = useState<"" | "link" | "keep">("");
  const [linkToId, setLinkToId] = useState("");

  // The parent mounts this component fresh each time the panel opens, so
  // state starts clean. On mount: focus the close button, close on Escape,
  // and lock background scroll.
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

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (file.size > MAX_ORIGINAL_RECEIPT_BYTES) {
      setError(`That photo is larger than ${formatMegabytes(MAX_ORIGINAL_RECEIPT_BYTES)} MB. Try a smaller photo or screenshot.`);
      return;
    }
    setPhase("extracting");
    // Resize large photos in the browser so the upload (and the base64 preview
    // returned by the server action) stay inside Vercel's 4.5 MB body limit.
    const prepared = await prepareReceiptFile(file);
    if (prepared.size > MAX_RECEIPT_BYTES) {
      setError(`That photo is still too large after resizing (over ${formatMegabytes(MAX_RECEIPT_BYTES)} MB). Try a smaller photo or screenshot.`);
      setPhase("choose");
      return;
    }
    setReceiptFile(prepared);
    const formData = new FormData();
    formData.append("file", prepared, prepared.name);
    try {
      const result = await extractReceipt(formData);
      if (!result.ok) {
        setError(result.error);
        setPhase("choose");
        return;
      }
      setDraft(result.draft);
      setFields({
        date: result.draft.date,
        vendor: result.draft.vendor,
        amount: result.draft.amount,
        category: result.draft.category,
      });
      setFileDuplicate(result.draft.fileDuplicate);
      setSimilar(result.draft.similar);
      setChoice("");
      setLinkToId(result.draft.fileDuplicate?.id ?? result.draft.similar[0]?.id ?? "");
      setPhase("review");
    } catch (err) {
      console.error(err);
      setError("Something went wrong while reading the receipt. Please try again.");
      setPhase("choose");
    }
  }

  async function handleConfirm() {
    if (!draft) return;
    setError(null);
    setPhase("saving");
    const formData = new FormData();
    formData.set("date", fields.date);
    formData.set("vendor", fields.vendor);
    formData.set("amount", fields.amount);
    formData.set("category", fields.category);
    formData.set("file_name", draft.fileName);
    formData.set("file_hash", draft.fileHash);
    formData.set("extracted_by_ai", "true");
    formData.set("duplicate_choice", choice);
    formData.set("link_to_id", linkToId);
    if (receiptFile) formData.set("receipt_file", receiptFile, receiptFile.name);

    try {
      const result = await saveExpense(formData);
      if (!result.ok) {
        if (result.needsChoice) {
          setFileDuplicate(result.fileDuplicate ?? null);
          setSimilar(result.similar ?? []);
          if (result.fileDuplicate) setLinkToId(result.fileDuplicate.id);
          else if (result.similar?.[0]) setLinkToId(result.similar[0].id);
        }
        setError(result.error ?? "Couldn't save the expense.");
        setPhase("review");
        return;
      }
      setReceiptWarning(result.receiptWarning ?? null);
      setPhase("saved");
      router.refresh();
    } catch (err) {
      console.error(err);
      setError("Something went wrong while saving. Please try again.");
      setPhase("review");
    }
  }

  const hasDuplicates = Boolean(fileDuplicate) || similar.length > 0;
  const canConfirm =
    fields.date && fields.vendor.trim() && fields.amount.trim() && fields.category &&
    (!hasDuplicates || choice !== "");

  return (
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-teal/40" onClick={onClose} aria-hidden />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-capture-heading"
        className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-line bg-cream shadow-2xl"
      >
        <div className="flex flex-col gap-5 p-6">
          <div className="flex items-start justify-between gap-3">
            <h2
              id="receipt-capture-heading"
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

          {phase === "choose" && (
            <>
              <p className="text-sm text-ink-muted">
                Upload a receipt photo. We&apos;ll extract the date, vendor,
                amount and category for you to review and correct before
                anything is saved.
              </p>
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-teal/40 bg-mint p-8 text-center text-sm font-medium text-teal hover:border-teal">
                <span>Choose a receipt image</span>
                <span className="text-xs font-normal text-teal/80">
                  {RECEIPT_UPLOAD_HINT}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    void handleFile(file);
                  }}
                />
              </label>
              {error && (
                <p role="alert" className="text-sm text-red-700">
                  {error}
                </p>
              )}
            </>
          )}

          {phase === "extracting" && (
            <p role="status" className="rounded-lg bg-mint p-5 text-sm text-teal">
              Reading the receipt…
            </p>
          )}

          {(phase === "review" || phase === "saving") && draft && (
            <>
              <span className="self-start rounded bg-amber-soft px-2.5 py-1 text-xs font-medium text-ink">
                Extracted by AI — check every field
              </span>

              {draft.previewUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={draft.previewUrl}
                  alt={`Receipt from ${fields.vendor || "vendor"}`}
                  className="max-h-56 w-full rounded-lg border border-line bg-white object-contain p-2"
                />
              )}

              {hasDuplicates && (
                <div
                  role="group"
                  aria-labelledby="duplicate-heading"
                  className="rounded-lg border border-amber bg-amber-soft/50 p-4 text-sm"
                >
                  <p id="duplicate-heading" className="font-semibold text-ink">
                    Possible duplicate
                  </p>
                  {fileDuplicate && (
                    <p className="mt-1 text-ink">
                      You already uploaded this exact file: {fileDuplicate.vendor},{" "}
                      {formatDate(fileDuplicate.date)}, {formatMoney(fileDuplicate.amount)}.
                    </p>
                  )}
                  {similar.length > 0 && (
                    <div className="mt-1 text-ink">
                      <p>An expense with the same amount and a date within 3 days already exists:</p>
                      <ul className="mt-1 list-inside list-disc">
                        {similar.map((item) => (
                          <li key={item.id}>
                            {item.vendor} · {formatDate(item.date)} · {formatMoney(item.amount)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <fieldset className="mt-3">
                    <legend className="font-medium text-ink">What would you like to do?</legend>
                    <label className="mt-1.5 flex items-start gap-2">
                      <input
                        type="radio"
                        name="duplicate_choice"
                        value="link"
                        checked={choice === "link"}
                        onChange={() => setChoice("link")}
                        className="mt-0.5 accent-teal"
                      />
                      <span>Same expense, link them</span>
                    </label>
                    <label className="mt-1.5 flex items-start gap-2">
                      <input
                        type="radio"
                        name="duplicate_choice"
                        value="keep"
                        checked={choice === "keep"}
                        onChange={() => setChoice("keep")}
                        className="mt-0.5 accent-teal"
                      />
                      <span>Different, keep both</span>
                    </label>
                  </fieldset>
                </div>
              )}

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

              <p className="text-sm text-xs text-ink-muted">
                Nothing is saved until you confirm.
              </p>

              <button
                type="button"
                onClick={() => void handleConfirm()}
                disabled={!canConfirm || phase === "saving"}
                className="rounded-md bg-teal px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-dark disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {phase === "saving" ? "Saving…" : "Confirm expense"}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-teal px-4 py-2.5 text-sm font-medium text-teal hover:bg-mint"
              >
                Cancel
              </button>
            </>
          )}

          {phase === "saved" && (
            <>
              <p role="status" className="rounded-lg bg-mint p-5 text-sm text-teal">
                Expense saved. Your cash out on the dashboard has been updated.
              </p>
              {receiptWarning && (
                <p role="alert" className="rounded-lg border border-amber bg-amber-soft/50 p-4 text-sm text-ink">
                  {receiptWarning}
                </p>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-md bg-teal px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-dark"
              >
                Done
              </button>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
