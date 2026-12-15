"use server";

import { redirect } from "next/navigation";
import { US_STATE_CODES } from "@/lib/onboarding/states";
import { validateBusinessProfile, type RawProfile } from "@/lib/onboarding/profile";
import { createClient } from "@/lib/supabase/server";

export type OnboardingState =
  | { status: "idle"; errors: Partial<Record<string, string>>; message?: string }
  | { status: "error"; errors: Partial<Record<string, string>>; message: string };

const PROFILE_FIELDS = [
  "name",
  "formation_state",
  "operating_state",
  "legal_structure",
  "tax_treatment",
  "gp_owned_by_natural_persons",
  "owner_estimated_tax",
  "has_employees",
  "uses_payroll_provider",
  "payroll_filing",
  "deposit_schedule",
  "pays_contractors",
  "collects_sales_tax",
  "sales_tax_frequency",
  "tx_revenue_above_threshold",
  "tx_franchise_tax_start_date",
  "tx_franchise_tax_start_unknown",
] as const;

export async function saveBusinessProfile(
  _prev: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/onboarding");

  const raw: RawProfile = {};
  for (const field of PROFILE_FIELDS) {
    const value = formData.get(field);
    if (typeof value === "string") raw[field] = value;
  }

  const result = validateBusinessProfile(raw, US_STATE_CODES);
  if (!result.ok) {
    return {
      status: "error",
      errors: result.errors as Record<string, string>,
      message: "Please fix the highlighted answers.",
    };
  }

  const { error } = await supabase.from("businesses").insert({
    ...result.profile,
    owner_id: user.id,
  });

  if (error) {
    if (error.code === "23505") {
      // unique(owner_id): this account already has a business profile.
      redirect("/dashboard");
    }
    return {
      status: "error",
      errors: {},
      message: "We couldn't save your business profile. Please try again.",
    };
  }

  redirect("/dashboard");
}
