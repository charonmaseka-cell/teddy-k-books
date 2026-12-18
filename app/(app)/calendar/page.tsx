import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { DuePill } from "@/components/pill";
import { ExternalIcon } from "@/components/icons";
import { BOI_NOTE, generateObligations } from "@/lib/compliance/engine";
import { isOverdue } from "@/lib/compliance/grouping";
import type { Obligation } from "@/lib/compliance/types";
import { formatDate, safeHttpUrl, todayIso } from "@/lib/format";
import { US_STATES } from "@/lib/onboarding/states";
import { createClient } from "@/lib/supabase/server";
import {
  addCustomObligation,
  deleteCustomObligation,
  saveObligationOverride,
  toggleObligationDone,
} from "./actions";

export const metadata = { title: "Calendar · Teddy K Books" };

function monthLabel(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function StatusLabel({ obligation }: { obligation: Obligation }) {
  if (obligation.status === "done") {
    return (
      <span className="rounded bg-mint px-2 py-0.5 text-xs font-medium text-teal">
        Done
      </span>
    );
  }
  if (obligation.status === "overdue") {
    return (
      <span className="rounded bg-amber px-2 py-0.5 text-xs font-medium text-ink">
        Overdue
      </span>
    );
  }
  if (obligation.status === "due_soon") {
    return (
      <span className="rounded bg-amber-soft px-2 py-0.5 text-xs font-medium text-ink">
        Due soon
      </span>
    );
  }
  return null;
}

function ObligationRow({ obligation }: { obligation: Obligation }) {
  const isCustom = obligation.jurisdiction === "owner-entered";
  const done = obligation.status === "done";
  // Only http(s) URLs become links; anything else is shown as plain text.
  const sourceUrl = safeHttpUrl(obligation.sourceUrl);

  return (
    <li className="border-b border-line py-4 last:border-b-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          {!isCustom && (
            <form action={toggleObligationDone}>
              <input type="hidden" name="obligation_key" value={obligation.ruleKey} />
              <input type="hidden" name="period" value={obligation.period} />
              <input
                type="hidden"
                name="currently_done"
                value={String(done)}
              />
              <button
                type="submit"
                role="checkbox"
                aria-checked={done}
                aria-label={`${done ? "Mark not done" : "Mark done"}: ${obligation.title}`}
                className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded border-2 ${
                  done ? "border-teal bg-teal text-white" : "border-teal/40 bg-white"
                }`}
              >
                {done && (
                  <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden>
                    <path
                      d="M5 10.5 8.5 14 15 6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
            </form>
          )}

          <div>
            <p
              className={`text-[15px] font-semibold ${done ? "text-ink-muted line-through" : "text-ink"}`}
            >
              {obligation.title}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-muted">
              <StatusLabel obligation={obligation} />
              {sourceUrl ? (
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded bg-mint px-2 py-1 font-medium text-teal hover:underline"
                >
                  <ExternalIcon className="h-3.5 w-3.5" />
                  Official source
                </a>
              ) : (
                obligation.sourceUrl && (
                  <span className="break-all">
                    Source: {obligation.sourceUrl}
                  </span>
                )
              )}
              {obligation.lastChecked && (
                <span>Checked {formatDate(obligation.lastChecked)}</span>
              )}
              {obligation.coverage === "partial" && (
                <span className="font-medium text-ink">Partial coverage</span>
              )}
              {obligation.tags.includes("confirm-with-cpa") && (
                <span className="font-medium text-ink">Confirm with your CPA</span>
              )}
              {obligation.tags.includes("first-report") && (
                <span className="font-medium text-ink">First annual report</span>
              )}
              {isCustom && <span>Your own date — shown as entered</span>}
            </div>

            {obligation.notes.length > 0 && (
              <ul className="mt-2 flex flex-col gap-1 text-xs text-ink-muted">
                {obligation.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            )}

            <details className="mt-2 text-sm">
              <summary className="cursor-pointer text-teal hover:underline">
                About this deadline
              </summary>
              <p className="mt-2 max-w-prose text-sm text-ink-muted">
                {obligation.explanation}
              </p>
            </details>

            {!isCustom && (
              <form
                action={saveObligationOverride}
                className="mt-3 flex flex-wrap items-center gap-2 text-xs"
              >
                <input type="hidden" name="obligation_key" value={obligation.ruleKey} />
                <input type="hidden" name="period" value={obligation.period} />
                <label className="text-ink-muted">
                  My date
                  <input
                    type="date"
                    name="override_date"
                    className="ml-2 rounded border border-line bg-white px-2 py-1 text-sm"
                  />
                </label>
                <button
                  type="submit"
                  className="rounded border border-teal px-2.5 py-1 font-medium text-teal hover:bg-mint"
                >
                  Save date
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {obligation.dueDate && <DuePill>Due {formatDate(obligation.dueDate)}</DuePill>}
          {isCustom && (
            <form action={deleteCustomObligation}>
              <input type="hidden" name="id" value={obligation.id.replace("owner-entered:", "")} />
              <button
                type="submit"
                className="rounded border border-line px-2.5 py-1 text-xs text-ink-muted hover:bg-mint"
                aria-label={`Delete ${obligation.title}`}
              >
                Delete
              </button>
            </form>
          )}
        </div>
      </div>
    </li>
  );
}

async function CalendarContent() {
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: business } = await supabase
    .from("businesses")
    .select("*")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!business) redirect("/onboarding");

  const [statusResult, customResult] = await Promise.all([
    supabase
      .from("obligation_status")
      .select("obligation_key, period, status, override_date")
      .eq("business_id", business.id),
    supabase
      .from("custom_obligations")
      .select("id, title, state, due_date, source_url, note")
      .eq("business_id", business.id)
      .order("due_date", { ascending: true }),
  ]);

  const statusRecords = Object.fromEntries(
    (statusResult.data ?? []).map((row) => [
      `${row.obligation_key}:${row.period}`,
      { status: row.status as "upcoming" | "done", overrideDate: row.override_date },
    ]),
  );

  const today = todayIso();
  const obligations = generateObligations(business, today, {
    lookbackDays: 30,
    statusRecords,
    ownerEntered: (customResult.data ?? []).map((row) => ({
      key: row.id as string,
      title: row.title as string,
      date: row.due_date as string,
      sourceUrl: row.source_url as string | null,
      explanation: (row.note as string | null) ?? undefined,
    })),
  });

  // Overdue = past due, not ticked off (last 30 days) — same rule as Home.
  // Everything else dated (today onwards, plus done items) is grouped by month.
  const overdue = obligations.filter((o) => isOverdue(o, today));
  const dated = obligations.filter(
    (o) => !o.unresolved && o.dueDate && !isOverdue(o, today),
  );
  const unresolved = obligations.filter((o) => o.unresolved);

  const byMonth = new Map<string, Obligation[]>();
  for (const obligation of dated) {
    const label = monthLabel(obligation.dueDate as string);
    const list = byMonth.get(label) ?? [];
    list.push(obligation);
    byMonth.set(label, list);
  }

  const inputClass =
    "w-full rounded-md border border-line bg-white px-3 py-2 text-sm";

  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-4xl font-semibold text-teal">
        Your deadlines
      </h1>
      <p className="mt-1 text-[15px] text-ink-muted">
        The next 12 months, built from your business profile. Tick items off,
        or set your own date if yours differs.
      </p>

      {overdue.length > 0 && (
        <section aria-labelledby="overdue-heading" className="mt-6">
          <h2
            id="overdue-heading"
            className="border-b border-line pb-3 font-display text-2xl font-semibold text-teal"
          >
            Overdue
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            Deadlines from the last 30 days that you haven&apos;t ticked off.
          </p>
          <ul>
            {overdue.map((obligation) => (
              <ObligationRow key={obligation.id} obligation={obligation} />
            ))}
          </ul>
        </section>
      )}

      {business.has_employees && (
        <section
          aria-labelledby="payroll-coverage-heading"
          className="mt-6 rounded-lg border-l-4 border-amber bg-mint p-5"
        >
          <h2
            id="payroll-coverage-heading"
            className="font-display text-xl font-semibold text-teal"
          >
            Payroll: partial coverage
          </h2>
          <p className="mt-1 text-sm text-ink">
            We remind you of the payroll items below. We do not track:
          </p>
          <ul className="mt-2 list-inside list-disc text-sm text-ink">
            <li>Semiweekly payroll tax deposit dates</li>
            <li>
              The next-day deposit rule (applicable taxes of $100,000 or more
              accumulated on any day)
            </li>
            <li>
              Quarterly FUTA deposits (required when FUTA liability is over $500)
            </li>
            <li>State payroll and unemployment filings</li>
          </ul>
          {business.uses_payroll_provider && (
            <p className="mt-2 text-sm font-medium text-teal">
              Usually handled by your payroll provider: confirm.
            </p>
          )}
        </section>
      )}

      <section
        aria-labelledby="boi-heading"
        className="mt-4 rounded-lg bg-mint p-5"
      >
        <h2 id="boi-heading" className="font-display text-lg font-semibold text-teal">
          {BOI_NOTE.title}
        </h2>
        <p className="mt-1 text-sm text-ink">{BOI_NOTE.message}</p>
        <p className="mt-1 text-sm text-ink-muted">{BOI_NOTE.explanation}</p>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
          <a
            href={BOI_NOTE.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded bg-white/70 px-2 py-1 font-medium text-teal hover:underline"
          >
            <ExternalIcon className="h-3.5 w-3.5" />
            Official source
          </a>
          <span>Checked {formatDate(BOI_NOTE.lastChecked)}</span>
        </div>
      </section>

      {unresolved.length > 0 && (
        <section aria-labelledby="needs-info-heading" className="mt-8">
          <h2
            id="needs-info-heading"
            className="font-display text-2xl font-semibold text-teal"
          >
            Needs your input
          </h2>
          <ul className="mt-3 flex flex-col gap-3">
            {unresolved.map((task) => (
              <li key={task.id} className="rounded-lg border border-amber bg-amber-soft/40 p-4">
                <p className="text-[15px] font-semibold text-ink">{task.title}</p>
                <p className="mt-1 text-sm text-ink">{task.resolution}</p>
                {task.sourceUrl && (
                  <a
                    href={task.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-teal hover:underline"
                  >
                    <ExternalIcon className="h-3.5 w-3.5" />
                    Official source
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {[...byMonth.entries()].map(([label, items]) => (
        <section key={label} aria-label={label} className="mt-8">
          <h2 className="border-b border-line pb-3 font-display text-2xl font-semibold text-teal">
            {label}
          </h2>
          <ul>
            {items.map((obligation) => (
              <ObligationRow key={obligation.id} obligation={obligation} />
            ))}
          </ul>
        </section>
      ))}

      {dated.length === 0 && (
        <p className="mt-6 text-sm text-ink-muted">
          No deadlines in the next 12 months for your profile.
        </p>
      )}

      <section aria-labelledby="custom-heading" className="mt-10">
        <details className="rounded-lg bg-mint p-5">
          <summary
            id="custom-heading"
            className="cursor-pointer font-display text-xl font-semibold text-teal"
          >
            Add a deadline for another state
          </summary>
          <p className="mt-2 text-sm text-ink-muted">
            Only Texas has a checked rules pack right now. For any other state,
            enter the date yourself — it is shown exactly as you enter it.
          </p>
          <form action={addCustomObligation} className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">
              What is due?
              <input name="title" required className={inputClass} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              State
              <select name="state" className={inputClass} defaultValue="">
                <option value="">Not state-specific</option>
                {US_STATES.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Due date
              <input type="date" name="due_date" required className={inputClass} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">
              Official source link (optional)
              <input
                name="source_url"
                type="url"
                placeholder="https://…"
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium sm:col-span-2">
              Note (optional)
              <input name="note" className={inputClass} />
            </label>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="rounded-md bg-teal px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-dark"
              >
                Add deadline
              </button>
            </div>
          </form>
        </details>
      </section>

      <p className="mt-6 text-xs text-ink-muted">
        Check with the IRS, the Texas Comptroller or your CPA. Teddy K Books
        reminds you of deadlines; it does not give tax advice.
      </p>
    </div>
  );
}

export default function CalendarPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-lg bg-mint p-6 text-sm text-teal">
          Loading your calendar…
        </div>
      }
    >
      <CalendarContent />
    </Suspense>
  );
}
