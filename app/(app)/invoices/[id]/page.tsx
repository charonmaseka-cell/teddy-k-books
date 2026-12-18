import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { PaymentForm } from "@/components/payment-form";
import { InvoiceStatusPill } from "@/components/pill";
import { formatDate, formatMoney, todayIso } from "@/lib/format";
import { balanceDueCents, parseMoneyToCents } from "@/lib/invoices/money";
import { invoiceStatus, type InvoiceStatus } from "@/lib/invoices/status";
import { whatsappEnabled } from "@/lib/features";
import { createClient } from "@/lib/supabase/server";
import { markInvoiceSent } from "../actions";

export const metadata = { title: "Invoice · Teddy K Books" };

async function InvoiceContent({ id }: { id: string }) {
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: business } = await supabase
    .from("businesses")
    .select("id, name, address, email, payment_instructions")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!business) redirect("/onboarding");

  const { data: invoice } = await supabase
    .from("invoices")
    .select(
      "id, number, issue_date, due_date, status, subtotal, total, customers(name, email, address), invoice_lines(description, quantity, unit_price, amount, position), payments(id, date, amount)",
    )
    .eq("id", id)
    .eq("business_id", business.id)
    .maybeSingle();
  if (!invoice) notFound();

  const customer = Array.isArray(invoice.customers)
    ? invoice.customers[0]
    : invoice.customers;

  const totalCents = parseMoneyToCents(String(invoice.total ?? 0));
  const payments = [...(invoice.payments ?? [])].sort((a, b) =>
    a.date < b.date ? 1 : -1,
  );
  const paidCents = payments.reduce(
    (sum, p) => sum + parseMoneyToCents(String(p.amount)),
    0,
  );
  const balanceCents = balanceDueCents(totalCents, paidCents);
  const status = invoiceStatus(
    {
      status: invoice.status as InvoiceStatus,
      dueDate: invoice.due_date,
      totalCents,
      paidCents,
    },
    todayIso(),
  );

  const lines = [...(invoice.invoice_lines ?? [])].sort(
    (a, b) => (a.position ?? 0) - (b.position ?? 0),
  );

  const showEmailHistory = whatsappEnabled();
  const [draftsResult, sendsResult] = showEmailHistory
    ? await Promise.all([
    supabase
      .from("email_drafts")
      .select("ref, status, recipient_email, subject, created_at")
      .eq("business_id", business.id)
      .eq("kind", "invoice")
      .eq("related_id", invoice.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("outbound_emails")
      .select("status, recipient_email, created_at, provider_message_id, error")
      .eq("business_id", business.id)
      .eq("kind", "invoice")
      .eq("related_id", invoice.id)
      .order("created_at", { ascending: false }),
  ])
    : [{ data: null }, { data: null }];
  const drafts = draftsResult.data ?? [];
  const sends = sendsResult.data ?? [];

  return (
    <div className="max-w-3xl">
      <Link href="/invoices" className="text-sm font-medium text-teal hover:underline">
        ← All invoices
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl font-semibold text-teal">
            {invoice.number}
          </h1>
          <p className="mt-1 text-[15px] text-ink-muted">
            {customer?.name ?? "—"} · Issued {formatDate(invoice.issue_date)} · Due{" "}
            {formatDate(invoice.due_date)}
          </p>
          <div className="mt-2">
            <InvoiceStatusPill status={status} />
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <a
            href={`/invoices/${invoice.id}/pdf`}
            className="rounded-lg bg-teal px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-dark"
          >
            Download PDF
          </a>
          {invoice.status === "draft" && (
            <form action={markInvoiceSent}>
              <input type="hidden" name="invoice_id" value={invoice.id} />
              <button
                type="submit"
                className="rounded-lg border border-teal px-4 py-2.5 text-sm font-medium text-teal hover:bg-mint"
              >
                Mark as sent
              </button>
            </form>
          )}
        </div>
      </div>

      <section aria-label="Invoice lines" className="mt-6">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-mint text-left text-teal">
              {["Description", "Qty", "Unit price", "Amount"].map((heading, index) => (
                <th
                  key={heading}
                  scope="col"
                  className={`px-4 py-2.5 text-xs font-semibold uppercase tracking-wide ${
                    index > 0 ? "text-right" : ""
                  }`}
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lines.map((line) => (
              <tr key={`${line.position}-${line.description}`} className="border-b border-line">
                <td className="px-4 py-3">{line.description}</td>
                <td className="px-4 py-3 text-right">{String(line.quantity)}</td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatMoney(parseMoneyToCents(String(line.unit_price)) / 100)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatMoney(parseMoneyToCents(String(line.amount)) / 100)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="mt-4 ml-auto max-w-xs rounded-lg bg-mint px-5 py-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-teal">Subtotal</dt>
            <dd className="tabular-nums">
              {formatMoney(parseMoneyToCents(String(invoice.subtotal ?? 0)) / 100)}
            </dd>
          </div>
          <div className="mt-1 flex justify-between font-semibold text-teal">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatMoney(totalCents / 100)}</dd>
          </div>
          <div className="mt-1 flex justify-between">
            <dt className="text-teal">Paid</dt>
            <dd className="tabular-nums">{formatMoney(paidCents / 100)}</dd>
          </div>
          <div className="mt-1 flex justify-between font-semibold text-teal">
            <dt>Balance due</dt>
            <dd className="tabular-nums">{formatMoney(balanceCents / 100)}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="payments-heading" className="mt-8">
        <h2 id="payments-heading" className="font-display text-2xl font-semibold text-teal">
          Payments
        </h2>
        {payments.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">No payments recorded yet.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {payments.map((payment) => (
              <li
                key={payment.id}
                className="flex items-center justify-between border-b border-line py-2 text-sm"
              >
                <span>{formatDate(payment.date)}</span>
                <span className="tabular-nums">
                  {formatMoney(parseMoneyToCents(String(payment.amount)) / 100)}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 rounded-lg bg-mint p-5">
          <h3 className="font-display text-lg font-semibold text-teal">
            Record a payment
          </h3>
          <PaymentForm invoiceId={invoice.id} balanceCents={balanceCents} />
        </div>
      </section>

      {showEmailHistory && (
      <section aria-labelledby="email-history-heading" className="mt-8">
        <h2
          id="email-history-heading"
          className="font-display text-2xl font-semibold text-teal"
        >
          Sending history
        </h2>
        {drafts.length === 0 && sends.length === 0 ? (
          <p className="mt-2 text-sm text-ink-muted">
            No email drafts yet. From your linked WhatsApp number, send “Email invoice{" "}
            {invoice.number} to {customer?.name ?? "the customer"}.” to prepare one.
          </p>
        ) : (
          <>
            {drafts.length > 0 && (
              <ul className="mt-3 flex flex-col">
                {drafts.map((draft) => (
                  <li
                    key={draft.ref}
                    className="flex flex-col gap-1 border-b border-line py-3 text-sm sm:flex-row sm:items-baseline sm:justify-between"
                  >
                    <span>
                      <span className="font-medium text-teal">{draft.ref}</span> · {draft.subject}{" "}
                      <span className="text-ink-muted">→ {draft.recipient_email}</span>
                    </span>
                    <span className="text-xs text-ink-muted">
                      <EmailStatusLabel status={draft.status} /> ·{" "}
                      {formatDate(String(draft.created_at).slice(0, 10))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {sends.length > 0 && (
              <ul className="mt-3 flex flex-col">
                {sends.map((send, index) => (
                  <li
                    key={`${send.provider_message_id ?? "send"}-${index}`}
                    className="flex flex-col gap-1 border-b border-line py-3 text-sm sm:flex-row sm:items-baseline sm:justify-between"
                  >
                    <span>
                      Sent to {send.recipient_email}
                      {send.error && (
                        <span className="block text-xs text-red-700">{send.error}</span>
                      )}
                    </span>
                    <span className="text-xs text-ink-muted">
                      <EmailStatusLabel status={send.status} /> ·{" "}
                      {formatDate(String(send.created_at).slice(0, 10))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        <p className="mt-2 text-xs text-ink-muted">
          “Sent” means the email provider accepted the message. “Delivered” is only shown once
          the provider reports delivery.
        </p>
      </section>
      )}
    </div>
  );
}

function EmailStatusLabel({ status }: { status: string }) {
  const labels: Record<string, string> = {
    draft: "Draft — awaiting your approval",
    approved: "Approved",
    queued: "Queued",
    sent: "Sent (accepted by provider)",
    delivered: "Delivered",
    failed: "Failed",
    uncertain: "Uncertain — check before retrying",
    cancelled: "Cancelled",
    superseded: "Superseded — document changed",
    expired: "Expired",
  };
  return <>{labels[status] ?? status}</>;
}

export default async function InvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <Suspense
      fallback={
        <div className="rounded-lg bg-mint p-6 text-sm text-teal">Loading invoice…</div>
      }
    >
      <InvoiceContent id={id} />
    </Suspense>
  );
}
