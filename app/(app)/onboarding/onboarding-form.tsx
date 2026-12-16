"use client";

import { useActionState, useState } from "react";
import {
  DEPOSIT_SCHEDULE_LABELS,
  DEPOSIT_SCHEDULES,
  ESTIMATED_TAX_ANSWERS,
  ESTIMATED_TAX_LABELS,
  LEGAL_STRUCTURES,
  LEGAL_STRUCTURE_LABELS,
  PAYROLL_FILINGS,
  PAYROLL_FILING_LABELS,
  SALES_TAX_FREQUENCIES,
  SALES_TAX_FREQUENCY_LABELS,
  TAX_TREATMENT_LABELS,
  TX_NO_TAX_DUE_THRESHOLD_USD,
  defaultEstimatedTaxAnswer,
  isTexasRelevant,
  showsEstimatedTaxQuestion,
  showsPartnershipOwnershipQuestion,
  showsTexasFranchiseQuestions,
  taxTreatmentsFor,
  texasTaxableEntityStatus,
  type LegalStructure,
  type TaxTreatment,
} from "@/lib/onboarding/profile";
import { US_STATES } from "@/lib/onboarding/states";
import { saveBusinessProfile, type OnboardingState } from "./actions";

const initialState: OnboardingState = { status: "idle", errors: {}, attempt: 0 };

type Values = {
  name: string;
  formation_state: string;
  operating_state: string;
  legal_structure: string;
  tax_treatment: string;
  gp_owned_by_natural_persons: string;
  owner_estimated_tax: string;
  has_employees: string;
  uses_payroll_provider: string;
  payroll_filing: string;
  deposit_schedule: string;
  pays_contractors: string;
  collects_sales_tax: string;
  sales_tax_frequency: string;
  tx_revenue_above_threshold: string;
  tx_franchise_tax_start_date: string;
  tx_franchise_tax_start_unknown: string;
};

const emptyValues: Values = {
  name: "",
  formation_state: "",
  operating_state: "",
  legal_structure: "",
  tax_treatment: "",
  gp_owned_by_natural_persons: "",
  owner_estimated_tax: "",
  has_employees: "",
  uses_payroll_provider: "",
  payroll_filing: "",
  deposit_schedule: "",
  pays_contractors: "",
  collects_sales_tax: "",
  sales_tax_frequency: "",
  tx_revenue_above_threshold: "",
  tx_franchise_tax_start_date: "",
  tx_franchise_tax_start_unknown: "",
};

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1 text-sm text-red-700">
      {message}
    </p>
  );
}

function Section({
  number,
  title,
  hint,
  children,
}: {
  number: number;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-t border-line pt-6">
      <h2 className="font-display text-xl font-semibold text-teal">
        <span className="mr-2 text-ink-muted">{number}.</span>
        {title}
      </h2>
      {hint && <p className="mt-1 text-sm text-ink-muted">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function RadioRow({
  name,
  legend,
  value,
  onChange,
  options,
  error,
}: {
  name: string;
  legend: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  error?: string;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="mt-2 flex flex-col gap-2">
        {options.map((option) => (
          <label key={option.value} className="flex items-start gap-2 text-sm">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="mt-0.5 accent-teal"
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      <FieldError message={error} />
    </fieldset>
  );
}

const YES_NO = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

export function OnboardingForm() {
  const [values, setValues] = useState<Values>(emptyValues);
  const [state, formAction, pending] = useActionState(
    saveBusinessProfile,
    initialState,
  );

  const errors = state.errors;

  function set<K extends keyof Values>(key: K, value: Values[K]) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  function changeStructure(structure: string) {
    setValues((v) => {
      const treatments = taxTreatmentsFor(structure as LegalStructure);
      const keepTreatment =
        v.tax_treatment && treatments.includes(v.tax_treatment as TaxTreatment);
      const treatment = keepTreatment ? v.tax_treatment : "";
      return {
        ...v,
        legal_structure: structure,
        tax_treatment: treatment,
        owner_estimated_tax: treatment
          ? (defaultEstimatedTaxAnswer(treatment as TaxTreatment) ?? "")
          : "",
        gp_owned_by_natural_persons:
          structure === "general_partnership" ? v.gp_owned_by_natural_persons : "",
      };
    });
  }

  function changeTreatment(treatment: string) {
    setValues((v) => ({
      ...v,
      tax_treatment: treatment,
      owner_estimated_tax: treatment
        ? (defaultEstimatedTaxAnswer(treatment as TaxTreatment) ?? "")
        : "",
    }));
  }

  function toggleStartUnknown(checked: boolean) {
    setValues((v) => ({
      ...v,
      tx_franchise_tax_start_unknown: checked ? "yes" : "",
      tx_franchise_tax_start_date: checked ? "" : v.tx_franchise_tax_start_date,
    }));
  }

  const structure = (values.legal_structure || null) as LegalStructure | null;
  const treatments = structure ? taxTreatmentsFor(structure) : [];

  const showEstimatedTax =
    !!values.tax_treatment &&
    showsEstimatedTaxQuestion(values.tax_treatment as TaxTreatment);

  const hasEmployees = values.has_employees === "yes";
  const collectsSalesTax = values.collects_sales_tax === "yes";

  const gpOwnedAnswer =
    values.gp_owned_by_natural_persons === ""
      ? null
      : values.gp_owned_by_natural_persons === "yes";

  const texasRelevant = isTexasRelevant(
    values.formation_state,
    values.operating_state,
  );
  const txStatus =
    structure && texasRelevant
      ? texasTaxableEntityStatus(structure, gpOwnedAnswer)
      : "unknown";
  const showTxFranchise =
    structure !== null && showsTexasFranchiseQuestions(structure, gpOwnedAnswer);

  const inputClass =
    "w-full rounded-md border border-line bg-white px-3 py-2 text-base outline-none focus:border-teal focus:ring-2 focus:ring-teal/20";

  return (
    // React resets the DOM form after a form action finishes. Remounting the
    // form on each completed attempt re-applies every controlled answer from
    // state, so nothing the owner typed or picked is lost on a failed save.
    <form
      key={state.attempt}
      action={formAction}
      className="flex flex-col gap-6"
      noValidate
    >
      <Section number={1} title="Your business">
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Business name
            <input
              type="text"
              name="name"
              value={values.name}
              onChange={(e) => set("name", e.target.value)}
              autoComplete="organization"
              placeholder="Maple & Main Bakery LLC"
              className={inputClass}
            />
            <FieldError message={errors.name} />
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-medium">
            State of formation
            <select
              name="formation_state"
              value={values.formation_state}
              onChange={(e) => set("formation_state", e.target.value)}
              className={inputClass}
            >
              <option value="">Choose a state</option>
              {US_STATES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
            <FieldError message={errors.formation_state} />
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-medium">
            State where the business operates
            <select
              name="operating_state"
              value={values.operating_state}
              onChange={(e) => set("operating_state", e.target.value)}
              className={inputClass}
            >
              <option value="">Choose a state</option>
              {US_STATES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
            <FieldError message={errors.operating_state} />
          </label>
        </div>
      </Section>

      <Section
        number={2}
        title="Legal structure"
        hint="How the business is set up. This drives state obligations."
      >
        <select
          name="legal_structure"
          value={values.legal_structure}
          onChange={(e) => changeStructure(e.target.value)}
          aria-label="Legal structure"
          className={inputClass}
        >
          <option value="">Choose a legal structure</option>
          {LEGAL_STRUCTURES.map((s) => (
            <option key={s} value={s}>
              {LEGAL_STRUCTURE_LABELS[s]}
            </option>
          ))}
        </select>
        <FieldError message={errors.legal_structure} />

        {structure && showsPartnershipOwnershipQuestion(structure) && (
          <div className="mt-4 ml-1 border-l-2 border-line pl-4">
            <RadioRow
              name="gp_owned_by_natural_persons"
              legend="Is the general partnership owned entirely by natural persons?"
              value={values.gp_owned_by_natural_persons}
              onChange={(v) => set("gp_owned_by_natural_persons", v)}
              options={YES_NO}
              error={errors.gp_owned_by_natural_persons}
            />
            <p className="mt-2 text-xs text-ink-muted">
              A general partnership owned entirely by natural persons is
              generally not a Texas franchise-tax taxable entity.
            </p>
          </div>
        )}
      </Section>

      <Section
        number={3}
        title="Federal tax treatment"
        hint="How the business is taxed federally. This drives federal obligations and is separate from the legal structure."
      >
        {!structure ? (
          <p className="text-sm text-ink-muted">
            Choose a legal structure first to see the valid options.
          </p>
        ) : (
          <RadioRow
            name="tax_treatment"
            legend="How is the business taxed federally?"
            value={values.tax_treatment}
            onChange={changeTreatment}
            options={treatments.map((t) => ({
              value: t,
              label: TAX_TREATMENT_LABELS[t],
            }))}
            error={errors.tax_treatment}
          />
        )}
      </Section>

      {showEstimatedTax && (
        <Section
          number={4}
          title="Personal estimated tax"
          hint="This is about you, the owner, not the business."
        >
          <RadioRow
            name="owner_estimated_tax"
            legend="Do you (the owner) make quarterly estimated tax payments?"
            value={values.owner_estimated_tax}
            onChange={(v) => set("owner_estimated_tax", v)}
            options={ESTIMATED_TAX_ANSWERS.map((a) => ({
              value: a,
              label: ESTIMATED_TAX_LABELS[a],
            }))}
            error={errors.owner_estimated_tax}
          />
          {values.owner_estimated_tax === "not_sure" && (
            <p className="mt-2 rounded-md bg-amber-soft px-3 py-2 text-sm text-ink">
              We&apos;ll show estimated tax reminders tagged{" "}
              <strong>confirm with your CPA</strong>.
            </p>
          )}
        </Section>
      )}

      <Section number={5} title="Employees">
        <div className="flex flex-col gap-4">
          <RadioRow
            name="has_employees"
            legend="Do you have W-2 employees?"
            value={values.has_employees}
            onChange={(v) => set("has_employees", v)}
            options={[
              { value: "no", label: "No employees" },
              { value: "yes", label: "Yes, I have employees" },
            ]}
            error={errors.has_employees}
          />

          {hasEmployees && (
            <div className="ml-1 flex flex-col gap-5 border-l-2 border-line pl-4">
              <RadioRow
                name="uses_payroll_provider"
                legend="Do you use a payroll provider (Gusto, ADP, etc.)?"
                value={values.uses_payroll_provider}
                onChange={(v) => set("uses_payroll_provider", v)}
                options={YES_NO}
                error={errors.uses_payroll_provider}
              />
              <RadioRow
                name="payroll_filing"
                legend="Which payroll return do you file?"
                value={values.payroll_filing}
                onChange={(v) => set("payroll_filing", v)}
                options={PAYROLL_FILINGS.map((f) => ({
                  value: f,
                  label: PAYROLL_FILING_LABELS[f],
                }))}
                error={errors.payroll_filing}
              />
              <RadioRow
                name="deposit_schedule"
                legend="What is your payroll tax deposit schedule?"
                value={values.deposit_schedule}
                onChange={(v) => set("deposit_schedule", v)}
                options={DEPOSIT_SCHEDULES.map((d) => ({
                  value: d,
                  label: DEPOSIT_SCHEDULE_LABELS[d],
                }))}
                error={errors.deposit_schedule}
              />
            </div>
          )}
        </div>
      </Section>

      <Section number={6} title="Independent contractors">
        <RadioRow
          name="pays_contractors"
          legend="Do you pay independent contractors (1099-NEC)?"
          value={values.pays_contractors}
          onChange={(v) => set("pays_contractors", v)}
          options={YES_NO}
          error={errors.pays_contractors}
        />
      </Section>

      <Section number={7} title="Sales tax">
        <div className="flex flex-col gap-4">
          <RadioRow
            name="collects_sales_tax"
            legend="Do you collect sales tax?"
            value={values.collects_sales_tax}
            onChange={(v) => set("collects_sales_tax", v)}
            options={YES_NO}
            error={errors.collects_sales_tax}
          />
          {collectsSalesTax && (
            <div className="ml-1 border-l-2 border-line pl-4">
              <RadioRow
                name="sales_tax_frequency"
                legend="How often do you file sales tax?"
                value={values.sales_tax_frequency}
                onChange={(v) => set("sales_tax_frequency", v)}
                options={SALES_TAX_FREQUENCIES.map((f) => ({
                  value: f,
                  label: SALES_TAX_FREQUENCY_LABELS[f],
                }))}
                error={errors.sales_tax_frequency}
              />
            </div>
          )}
        </div>
      </Section>

      {texasRelevant && structure && (
        <Section
          number={8}
          title="Texas franchise tax"
          hint="Texas only. We use these answers to decide whether you have a franchise tax report, PIR or OIR, and when your first report is due."
        >
          {txStatus === "not_taxable" ? (
            <p className="rounded-md bg-mint px-3 py-2 text-sm text-teal">
              {structure === "sole_proprietorship"
                ? "An ordinary sole proprietorship (not an LLC) is generally not a Texas franchise-tax taxable entity, so we won't add a franchise tax report, PIR or OIR. Any sales tax filing you told us about is still included."
                : "A general partnership owned entirely by natural persons is generally not a Texas franchise-tax taxable entity, so we won't add a franchise tax report, PIR or OIR. Any sales tax filing you told us about is still included."}
            </p>
          ) : txStatus === "taxable" && showTxFranchise ? (
            <div className="flex flex-col gap-5">
              <RadioRow
                name="tx_revenue_above_threshold"
                legend={`Is your annualized total revenue above $${TX_NO_TAX_DUE_THRESHOLD_USD.toLocaleString("en-US")} (the no-tax-due threshold for the 2026 and 2027 reports)?`}
                value={values.tx_revenue_above_threshold}
                onChange={(v) => set("tx_revenue_above_threshold", v)}
                options={[
                  { value: "no", label: "No, at or below $2.65 million" },
                  { value: "yes", label: "Yes, above $2.65 million" },
                ]}
                error={errors.tx_revenue_above_threshold}
              />

              <fieldset>
                <legend className="text-sm font-medium">
                  When did the business first become subject to Texas franchise
                  tax?
                </legend>
                <p className="mt-1 text-xs text-ink-muted">
                  The first annual report is generally due May 15 of the
                  following year. If you&apos;re not sure, we&apos;ll add a task
                  to confirm the date with the Texas Comptroller.
                </p>
                <input
                  type="date"
                  name="tx_franchise_tax_start_date"
                  value={values.tx_franchise_tax_start_date}
                  onChange={(e) => set("tx_franchise_tax_start_date", e.target.value)}
                  disabled={values.tx_franchise_tax_start_unknown === "yes"}
                  className={`${inputClass} mt-2 disabled:bg-cream disabled:text-ink-muted`}
                />
                <label className="mt-2 flex items-center gap-2 text-sm accent-teal">
                  <input
                    type="checkbox"
                    name="tx_franchise_tax_start_unknown"
                    value="yes"
                    checked={values.tx_franchise_tax_start_unknown === "yes"}
                    onChange={(e) => toggleStartUnknown(e.target.checked)}
                  />
                  <span>I don&apos;t know the date</span>
                </label>
                <FieldError message={errors.tx_franchise_tax_start_date} />
              </fieldset>
            </div>
          ) : null}
        </Section>
      )}

      {state.status === "error" && state.message && (
        <p role="alert" className="text-sm text-red-700">
          {state.message}
        </p>
      )}

      <div className="border-t border-line pt-6">
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-md bg-teal px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-dark disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {pending ? "Saving…" : "Save business profile"}
        </button>
      </div>
    </form>
  );
}
