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
    <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl font-semibold text-teal">
              Your books, at a glance
            </h1>
            <p className="mt-1 text-[15px] text-ink-muted">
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
              className="inline-flex items-center gap-2 rounded-lg bg-teal px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-dark"
            >
              <CameraIcon className="h-5 w-5" />
              Capture receipt
            </button>
            <Link
              href="/invoices/new"
              className="inline-flex items-center gap-2 rounded-lg border border-teal px-4 py-2.5 text-sm font-medium text-teal hover:bg-mint"
            >
              <PlusIcon className="h-5 w-5" />
              New invoice
            </Link>
          </div>
        </div>

        <section aria-label="Cash overview" className="mt-6">
          <div className="grid grid-cols-1 gap-5 rounded-lg bg-mint px-6 py-5 sm:grid-cols-3 sm:gap-0">
            <CashFigure label="Cash in" amount={cashIn} />
            <CashFigure label="Cash out" amount={cashOut} bordered />
            <CashFigure label="Cash surplus" amount={cashSurplus} bordered />
          </div>
          <p className="mt-3 text-sm text-ink">
            Tax set-aside estimate · {setAsideRate}% ·{" "}
            <strong>{formatMoney(setAside)}</strong>
          </p>
          {setAsideNote && <p className="mt-1 text-sm text-ink">{setAsideNote}</p>}
          <p className="mt-1 text-xs text-ink-muted">
            The tax set-aside is your own percentage of cash surplus — an
            estimate, not tax advice. Cash surplus is not profit.
          </p>
        </section>

        <section aria-labelledby="invoices-heading" className="mt-8">
          <div className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
            <h2
              id="invoices-heading"
              className="font-display text-2xl font-semibold text-teal"
            >
              Invoices
            </h2>
            <Link
              href="/invoices"
              className="inline-flex items-center gap-2 text-sm font-medium text-teal hover:underline"
            >
              View all invoices
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-sm">
              <thead>
                <tr className="bg-mint text-left text-teal">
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
                    <td colSpan={5} className="px-4 py-6 text-sm text-ink-muted">
                      No invoices yet. Use “New invoice” on the Invoices page to
                      create one, record payments and download its PDF.
                    </td>
                  </tr>
                ) : (
                  invoices.map((invoice) => (
                    <tr key={invoice.id} className="border-b border-line">
                      <Td>{invoice.number}</Td>
                      <Td>{invoice.customer}</Td>
                      <Td>{formatDate(invoice.date)}</Td>
                      <Td className="text-right tabular-nums">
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

        <section aria-labelledby="coming-up-heading" className="mt-8">
          <div className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
            <h2
              id="coming-up-heading"
              className="font-display text-2xl font-semibold text-teal"
            >
              Coming up
            </h2>
            <Link
              href="/calendar"
              className="inline-flex items-center gap-2 text-sm font-medium text-teal hover:underline"
            >
              View calendar
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>
          <div role="group" aria-labelledby="home-overdue-heading" className="mt-4">
            <h3
              id="home-overdue-heading"
              className="text-sm font-semibold uppercase tracking-wide text-ink"
            >
              Overdue
            </h3>
            <p className="mt-1 text-xs text-ink-muted">
              Past due, not ticked off, from the last 30 days.
            </p>
            {overdue.length === 0 ? (
              <p className="px-1 py-4 text-sm text-ink-muted">Nothing overdue.</p>
            ) : (
              <ul className="flex flex-col">
                {overdue.map((deadline) => (
                  <DeadlineItem key={deadline.id} deadline={deadline} />
                ))}
              </ul>
            )}
          </div>

          <div role="group" aria-labelledby="home-coming-up-heading" className="mt-6">
            <h3
              id="home-coming-up-heading"
              className="text-sm font-semibold uppercase tracking-wide text-ink"
            >
              Coming up
            </h3>
            <p className="mt-1 text-xs text-ink-muted">Due today or later.</p>
            {deadlines.length === 0 ? (
              <p className="px-1 py-4 text-sm text-ink-muted">
                No deadlines in the next 12 months for your profile yet. Check the
                calendar for the full list.
              </p>
            ) : (
              <ul className="flex flex-col">
                {deadlines.map((deadline) => (
                  <DeadlineItem key={deadline.id} deadline={deadline} />
                ))}
              </ul>
            )}
          </div>
          <p className="mt-3 text-xs text-ink-muted">
            Check with the IRS, the Texas Comptroller or your CPA. Teddy K Books
            reminds you of deadlines; it does not give tax advice.
          </p>
        </section>
      </div>

      {showReceiptPanel && <ReceiptCapturePanel onClose={closeReceiptPanel} />}
    </div>
  );
}

function DeadlineItem({ deadline }: { deadline: HomeDeadline }) {
  return (
    <li className="flex flex-col gap-2 border-b border-line py-4 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <p className="text-[15px] font-semibold text-ink">{deadline.title}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
          {deadline.sourceUrl && (
            <a
              href={deadline.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded bg-mint px-2 py-1 font-medium text-teal hover:underline"
            >
              <ExternalIcon className="h-3.5 w-3.5" />
              Official source
            </a>
          )}
          {deadline.lastChecked && (
            <span>Checked {formatDate(deadline.lastChecked)}</span>
          )}
          {deadline.tags.includes("confirm-with-cpa") && (
            <span className="font-medium text-ink">Confirm with your CPA</span>
          )}
          {deadline.notes
            .filter((n) => n.includes("payroll provider"))
            .map((note) => (
              <span key={note} className="font-medium text-ink">
                {note}
              </span>
            ))}
        </div>
      </div>
      <DuePill>Due {formatDate(deadline.dueDate)}</DuePill>
    </li>
  );
}

function CashFigure({
  label,
  amount,
  bordered = false,
}: {
  label: string;
  amount: number;
  bordered?: boolean;
}) {
  return (
    <div className={bordered ? "sm:border-l sm:border-teal/20 sm:pl-6" : ""}>
      <p className="text-sm font-medium text-teal">{label}</p>
      <p className="mt-1 font-display text-4xl font-semibold text-teal tabular-nums">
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
      className={`px-4 py-2.5 text-xs font-semibold uppercase tracking-wide ${className}`}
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
  return <td className={`px-4 py-3 ${className}`}>{children}</td>;
}
