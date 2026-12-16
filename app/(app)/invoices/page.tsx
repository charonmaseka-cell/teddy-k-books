import { InvoiceStatusPill } from "@/components/pill";

export const metadata = { title: "Invoices · Teddy K Books" };

/** Placeholder state: invoices, PDF download and payments are Thursday's step. */
export default function InvoicesPage() {
  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-4xl font-semibold text-teal">Invoices</h1>
      <p className="mt-1 text-[15px] text-ink-muted">
        Customers, line items, PDF download and payment recording.
      </p>
      <div className="mt-6 rounded-lg bg-mint p-6">
        <p className="text-sm text-teal">
          Not built yet — this is the next step on the plan. Invoice statuses
          will be{" "}
          <span className="inline-flex flex-wrap gap-1 align-middle">
            <InvoiceStatusPill status="draft" />
            <InvoiceStatusPill status="sent" />
            <InvoiceStatusPill status="paid" />
            <InvoiceStatusPill status="overdue" />
          </span>
          .
        </p>
      </div>
    </div>
  );
}
