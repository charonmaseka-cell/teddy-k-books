/** Status pills. Invoice statuses are only Draft, Sent, Paid, Overdue. */

const INVOICE_STYLES: Record<string, string> = {
  draft: "bg-mint text-teal",
  sent: "bg-amber-soft text-ink",
  paid: "bg-mint text-teal",
  overdue: "bg-amber text-ink",
};

const INVOICE_LABELS: Record<string, string> = {
  draft: "Draft",
  sent: "Sent",
  paid: "Paid",
  overdue: "Overdue",
};

export function InvoiceStatusPill({ status }: { status: string }) {
  const style = INVOICE_STYLES[status] ?? "bg-mint text-teal";
  return (
    <span
      className={`inline-block rounded px-2.5 py-1 text-xs font-medium ${style}`}
    >
      {INVOICE_LABELS[status] ?? status}
    </span>
  );
}

export function DuePill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block whitespace-nowrap rounded bg-amber-soft px-2.5 py-1 text-xs font-medium text-ink">
      {children}
    </span>
  );
}

export function TagPill({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block rounded bg-mint px-2.5 py-1 text-xs font-medium text-teal">
      {children}
    </span>
  );
}
