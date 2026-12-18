import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { InvoiceDetailsForm } from "@/components/invoice-details-form";
import { WhatsAppLinkForm } from "@/components/whatsapp-link-form";
import { displayWhatsAppNumber } from "@/lib/whatsapp/twilio";
import { getConfiguredWhatsAppProvider } from "@/lib/whatsapp/provider";
import { whatsappEnabled } from "@/lib/features";
import {
  LEGAL_STRUCTURE_LABELS,
  TAX_TREATMENT_LABELS,
  type LegalStructure,
  type TaxTreatment,
} from "@/lib/onboarding/profile";
import { US_STATES } from "@/lib/onboarding/states";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Settings · Teddy K Books" };

function stateName(code: string | null) {
  return code ? (US_STATES.find((s) => s.code === code)?.name ?? code) : "—";
}

async function SettingsContent() {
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

  const showWhatsApp = whatsappEnabled();
  const { data: whatsappLink } = showWhatsApp
    ? await supabase
        .from("whatsapp_links")
        .select("id, phone_e164, linked_at")
        .eq("business_id", business.id)
        .eq("status", "active")
        .maybeSingle()
    : { data: null };
  // The sandbox number is only shown when Twilio is the active provider.
  const whatsappProvider = showWhatsApp ? getConfiguredWhatsAppProvider() : null;
  const sandboxNumber =
    whatsappProvider === "twilio"
      ? displayWhatsAppNumber(process.env.TWILIO_WHATSAPP_FROM)
      : null;

  const rows: [string, string][] = [
    ["Business name", business.name],
    ["State of formation", stateName(business.formation_state)],
    ["State where it operates", stateName(business.operating_state)],
    [
      "Legal structure",
      LEGAL_STRUCTURE_LABELS[business.legal_structure as LegalStructure],
    ],
    [
      "Federal tax treatment",
      TAX_TREATMENT_LABELS[business.tax_treatment as TaxTreatment],
    ],
    ["W-2 employees", business.has_employees ? "Yes" : "No"],
    [
      "Pays independent contractors",
      business.pays_contractors ? "Yes" : "No",
    ],
    [
      "Collects sales tax",
      business.collects_sales_tax
        ? `Yes (${business.sales_tax_frequency ?? "frequency not set"})`
        : "No",
    ],
    ["Signed in as", user.email ?? "—"],
  ];

  return (
    <div className="max-w-2xl">
      <h1 className="font-display text-4xl font-semibold text-teal">Settings</h1>
      <p className="mt-1 text-[15px] text-ink-muted">
        Your business profile drives your deadline calendar.
      </p>
      <dl className="mt-6 divide-y divide-line rounded-lg bg-mint">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
          >
            <dt className="text-sm font-medium text-teal">{label}</dt>
            <dd className="text-sm text-ink sm:text-right">{value}</dd>
          </div>
        ))}
      </dl>
      <section aria-labelledby="invoice-details-heading" className="mt-8 rounded-lg bg-mint p-5">
        <h2
          id="invoice-details-heading"
          className="font-display text-xl font-semibold text-teal"
        >
          Invoice details
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          These appear on your invoice PDFs.
        </p>
        <InvoiceDetailsForm
          address={business.address}
          email={business.email}
          paymentInstructions={business.payment_instructions}
        />
      </section>

      {showWhatsApp && (
      <section aria-labelledby="whatsapp-heading" className="mt-8 rounded-lg bg-mint p-5">
        <h2
          id="whatsapp-heading"
          className="font-display text-xl font-semibold text-teal"
        >
          WhatsApp
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Link your WhatsApp number to capture receipts by message. Each number is linked to
          one business.
        </p>
        <WhatsAppLinkForm
          link={
            whatsappLink
              ? {
                  id: whatsappLink.id as string,
                  phone: whatsappLink.phone_e164 as string,
                  linkedAt: whatsappLink.linked_at as string,
                }
              : null
          }
          sandboxNumber={sandboxNumber}
        />
      </section>
      )}

      <p className="mt-4 text-sm text-ink-muted">
        Editing the rest of the profile and the tax set-aside percentage are not
        built yet.
      </p>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-lg bg-mint p-6 text-sm text-teal">Loading…</div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
