"use client";

import Link from "next/link";
import { useCallback, useRef, useState } from "react";
import { cashSurplus as computeCashSurplus, setAsideMessage, suggestSetAside } from "@/lib/cash";
import { formatDate, formatMoney } from "@/lib/format";
import { ArrowRightIcon, CameraIcon, ExternalIcon, PlusIcon } from "./icons";
import { DuePill, InvoiceStatusPill } from "./pill";
import { ReceiptCapturePanel } from "./receipt-capture-panel";

export type HomeInvoice = {
  id: string;
  number: string;
  customer: string;
  date: string;
  amount: number;
  status: string;
};

export type HomeDeadline = {
  id: string;
  title: string;
  dueDate: string;
  sourceUrl: string | null;
  lastChecked: string | null;
  tags: string[];
  notes: string[];
};

/**
 * Home dashboard. Colours below are scoped to this component only (pale
 * green-tinted ivory #F3F7F0, warm white cards #FCFDF9, deep green #174A38,
 * sage #DFEBDD, borders #DCE5DA, main text #17352B); the rest of the app keeps
 * its own design tokens.
 */
export function HomeDashboard({
  cashIn,
  cashOut,
  setAsideRate,
  invoices,
  deadlines,
  overdue = [],
}: {
  cashIn: number;
  cashOut: number;
  setAsideRate: number;
  invoices: HomeInvoice[];
  deadlines: HomeDeadline[];
  overdue?: HomeDeadline[];
}) {
  const [showReceiptPanel, setShowReceiptPanel] = useState(false);
  const captureButtonRef = useRef<HTMLButtonElement>(null);

  const closeReceiptPanel = useCallback(() => {
    setShowReceiptPanel(false);
    captureButtonRef.current?.focus();
  }, []);

  const cashSurplus = computeCashSurplus(cashIn, cashOut);
  const setAside = suggestSetAside(cashSurplus, setAsideRate);
  const setAsideNote = setAsideMessage(cashSurplus);

  return (
    <>
      <div className="-mx-6 -my-8 min-h-screen bg-[#F3F7F0] px-6 py-8 text-[#17352B] lg:-mx-10 lg:-my-10 lg:px-10 lg:py-10">
        <div className="mx-auto w-full max-w-6xl">
          <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
            <div className="min-w-0">
              <h1 className="font-display text-3xl font-semibold text-[#174A38] sm:text-4xl">
                Your books, at a glance
              </h1>
              <p className="mt-1 text-[15px] text-[#17352B]/70">
                A clear view of your cash and what comes next.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                ref={captureButtonRef}
                type="button"
                onClick={() => setShowReceiptPanel(true)}
                aria-haspopup="dialog"
                aria-expanded={showReceiptPanel}
                className="inline-flex items-center gap-2 rounded-xl bg-[#174A38] px-4 py-2.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(23,74,56,0.25)] transition-colors hover:bg-[#123A2C]"
              >
                <CameraIcon className="h-5 w-5" />
                Capture receipt
              </button>
              <Link
                href="/invoices/new"
                className="inline-flex items-center gap-2 rounded-xl border border-[#DCE5DA] bg-[#FCFDF9] px-4 py-2.5 text-sm font-medium text-[#174A38] shadow-[0_1px_2px_rgba(23,53,43,0.05)] transition-colors hover:bg-[#DFEBDD]"
              >
                <PlusIcon className="h-5 w-5" />
                New invoice
              </Link>
            </div>
          </header>

          <section aria-label="Cash overview" className="mt-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <CashCard label="Cash in" amount={cashIn} />
              <CashCard label="Cash out" amount={cashOut} />
              <CashCard label="Cash surplus" amount={cashSurplus} emphasis />
            </div>

            <div className="mt-4 rounded-xl border border-[#DCE5DA] bg-[#DFEBDD]/60 px-5 py-4">
              <p className="text-sm font-medium text-[#174A38]">
                Tax set-aside estimate · {setAsideRate}% ·{" "}
                <strong className="font-semibold tabular-nums">
                  {formatMoney(setAside)}
                </strong>
              </p>
              {setAsideNote && (
                <p className="mt-1 text-sm text-[#17352B]">{setAsideNote}</p>
              )}
              <p className="mt-1 text-xs text-[#17352B]/65">
                The tax set-aside is your own percentage of cash surplus — an
                estimate, not tax advice. Cash surplus is not profit.
              </p>
            </div>
          </section>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            <section
              aria-labelledby="invoices-heading"
              className="min-w-0 rounded-xl border border-[#DCE5DA] bg-[#FCFDF9] p-5 shadow-[0_1px_2px_rgba(23,53,43,0.05)] sm:p-6 lg:col-span-7"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2
                  id="invoices-heading"
                  className="font-display text-2xl font-semibold text-[#174A38]"
                >
                  Recent invoices
                </h2>
                <Link
                  href="/invoices"
                  className="inline-flex items-center gap-2 text-sm font-medium text-[#174A38] hover:underline"
                >
                  View all invoices
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[460px] border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#DCE5DA] text-left text-xs font-semibold uppercase tracking-wide text-[#17352B]/60">
                      <Th>Invoice #</Th>
                      <Th>Customer</Th>
                      <Th>Date</Th>
                      <Th className="text-right">Amount</Th>
                      <Th>Status</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-sm text-[#17352B]/65">
                          No invoices yet. Use “New invoice” on the Invoices page
                          to create one, record payments and download its PDF.
                        </td>
                      </tr>
                    ) : (
                      invoices.map((invoice) => (
                        <tr
                          key={invoice.id}
                          className="border-b border-[#DCE5DA]/70 last:border-b-0"
                        >
                          <Td>
                            <Link
                              href={`/invoices/${invoice.id}`}
                              className="font-medium text-[#174A38] hover:underline"
                            >
                              {invoice.number}
                            </Link>
                          </Td>
                          <Td>{invoice.customer}</Td>
                          <Td className="whitespace-nowrap">
                            {formatDate(invoice.date)}
                          </Td>
                          <Td className="whitespace-nowrap text-right tabular-nums">
                            {formatMoney(invoice.amount)}
                          </Td>
                          <Td>
                            <InvoiceStatusPill status={invoice.status} />
                          </Td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section
              aria-labelledby="deadlines-heading"
              className="min-w-0 rounded-xl border border-[#DCE5DA] bg-[#FCFDF9] p-5 shadow-[0_1px_2px_rgba(23,53,43,0.05)] sm:p-6 lg:col-span-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2
                  id="deadlines-heading"
                  className="font-display text-2xl font-semibold text-[#174A38]"
                >
                  Deadlines
                </h2>
                <Link
                  href="/calendar"
                  className="inline-flex items-center gap-2 text-sm font-medium text-[#174A38] hover:underline"
                >
                  View calendar
                  <ArrowRightIcon className="h-4 w-4" />
                </Link>
              </div>

              <div
                role="group"
                aria-labelledby="home-overdue-heading"
                className="mt-4"
              >
                <h3
                  id="home-overdue-heading"
                  className="text-xs font-semibold uppercase tracking-wide text-[#17352B]/60"
                >
                  Overdue
                </h3>
                <p className="mt-1 text-xs text-[#17352B]/60">
                  Past due, not ticked off, from the last 30 days.
                </p>
                {overdue.length === 0 ? (
                  <p className="py-3 text-sm text-[#17352B]/65">
                    Nothing overdue.
                  </p>
                ) : (
                  <ul className="flex flex-col">
                    {overdue.map((deadline) => (
                      <DeadlineItem key={deadline.id} deadline={deadline} />
                    ))}
                  </ul>
                )}
              </div>

              <div
                role="group"
                aria-labelledby="home-coming-up-heading"
                className="mt-5 border-t border-[#DCE5DA] pt-4"
              >
                <h3
                  id="home-coming-up-heading"
                  className="text-xs font-semibold uppercase tracking-wide text-[#17352B]/60"
                >
                  Coming up
                </h3>
                <p className="mt-1 text-xs text-[#17352B]/60">
                  Due today or later.
                </p>
                {deadlines.length === 0 ? (
                  <p className="py-3 text-sm text-[#17352B]/65">
                    No deadlines in the next 12 months for your profile yet.
                    Check the calendar for the full list.
                  </p>
                ) : (
                  <ul className="flex flex-col">
                    {deadlines.map((deadline) => (
                      <DeadlineItem key={deadline.id} deadline={deadline} />
                    ))}
                  </ul>
                )}
              </div>

              <p className="mt-4 border-t border-[#DCE5DA] pt-4 text-xs text-[#17352B]/60">
                Check with the IRS, the Texas Comptroller or your CPA. Teddy K
                Books reminds you of deadlines; it does not give tax advice.
              </p>
            </section>
          </div>
        </div>
      </div>

      {showReceiptPanel && <ReceiptCapturePanel onClose={closeReceiptPanel} />}
    </>
  );
}

function DeadlineItem({ deadline }: { deadline: HomeDeadline }) {
  return (
    <li className="flex flex-col gap-2 border-b border-[#DCE5DA]/70 py-3.5 last:border-b-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <p className="text-[15px] font-semibold text-[#17352B]">
          {deadline.title}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#17352B]/65">
          {deadline.sourceUrl && (
            <a
              href={deadline.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#DFEBDD] px-2 py-1 font-medium text-[#174A38] hover:underline"
            >
              <ExternalIcon className="h-3.5 w-3.5" />
              Official source
            </a>
          )}
          {deadline.lastChecked && (
            <span>Checked {formatDate(deadline.lastChecked)}</span>
          )}
          {deadline.tags.includes("confirm-with-cpa") && (
            <span className="font-medium text-[#17352B]">
              Confirm with your CPA
            </span>
          )}
          {deadline.notes
            .filter((n) => n.includes("payroll provider"))
            .map((note) => (
              <span key={note} className="font-medium text-[#17352B]">
                {note}
              </span>
            ))}
        </div>
      </div>
      <span className="shrink-0 self-start">
        <DuePill>Due {formatDate(deadline.dueDate)}</DuePill>
      </span>
    </li>
  );
}

function CashCard({
  label,
  amount,
  emphasis = false,
}: {
  label: string;
  amount: number;
  emphasis?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-5 shadow-[0_1px_2px_rgba(23,53,43,0.05)] sm:p-6 ${
        emphasis
          ? "border-[#174A38] bg-[#174A38] text-white shadow-[0_2px_6px_rgba(23,74,56,0.18)]"
          : "border-[#DCE5DA] bg-[#FCFDF9] text-[#17352B]"
      }`}
    >
      <p
        className={`text-sm font-medium ${
          emphasis ? "text-white/75" : "text-[#17352B]/65"
        }`}
      >
        {label}
      </p>
      <p
        className={`mt-2 break-words font-display text-3xl font-semibold tabular-nums sm:text-4xl ${
          emphasis ? "text-white" : "text-[#174A38]"
        }`}
      >
        {formatMoney(amount)}
      </p>
    </div>
  );
}

function Th({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={`px-3 py-2.5 first:pl-0 last:pr-0 ${className}`}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <td className={`px-3 py-3 first:pl-0 last:pr-0 ${className}`}>
      {children}
    </td>
  );
}
