"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { safeHttpUrl } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function getOwnedBusiness(supabase: Supabase) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: business } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!business) redirect("/onboarding");

  return business;
}

function refresh() {
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
}

/** Tick an obligation off (or un-tick it). */
export async function toggleObligationDone(formData: FormData) {
  const supabase = await createClient();
  const business = await getOwnedBusiness(supabase);

  const obligationKey = String(formData.get("obligation_key") ?? "");
  const period = String(formData.get("period") ?? "");
  const currentlyDone = formData.get("currently_done") === "true";
  if (!obligationKey || !period) return;

  const { error } = await supabase.from("obligation_status").upsert(
    {
      business_id: business.id,
      obligation_key: obligationKey,
      period,
      status: currentlyDone ? "upcoming" : "done",
      done_at: currentlyDone ? null : new Date().toISOString(),
    },
    { onConflict: "business_id,obligation_key,period" },
  );

  if (error) console.error("[toggleObligationDone]", error);
  refresh();
}

/** Override any obligation's date. */
export async function saveObligationOverride(formData: FormData) {
  const supabase = await createClient();
  const business = await getOwnedBusiness(supabase);

  const obligationKey = String(formData.get("obligation_key") ?? "");
  const period = String(formData.get("period") ?? "");
  const overrideDate = String(formData.get("override_date") ?? "");
  if (!obligationKey || !period) return;

  const { error } = await supabase.from("obligation_status").upsert(
    {
      business_id: business.id,
      obligation_key: obligationKey,
      period,
      override_date: overrideDate || null,
    },
    { onConflict: "business_id,obligation_key,period" },
  );

  if (error) console.error("[saveObligationOverride]", error);
  refresh();
}

/** Add a deadline for a state that has no rules pack. Shown exactly as entered. */
export async function addCustomObligation(formData: FormData) {
  const supabase = await createClient();
  const business = await getOwnedBusiness(supabase);

  const title = String(formData.get("title") ?? "").trim();
  const state = String(formData.get("state") ?? "").trim().toUpperCase();
  const dueDate = String(formData.get("due_date") ?? "").trim();
  const sourceUrl = String(formData.get("source_url") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim();

  if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return;
  // Only http:// or https:// links are accepted; anything else is rejected.
  const safeSourceUrl = sourceUrl ? safeHttpUrl(sourceUrl) : null;
  if (sourceUrl && !safeSourceUrl) return;

  const { error } = await supabase.from("custom_obligations").insert({
    business_id: business.id,
    title,
    state: state || null,
    due_date: dueDate,
    source_url: safeSourceUrl,
    note: note || null,
  });

  if (error) console.error("[addCustomObligation]", error);
  refresh();
}

export async function deleteCustomObligation(formData: FormData) {
  const supabase = await createClient();
  const business = await getOwnedBusiness(supabase);

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const { error } = await supabase
    .from("custom_obligations")
    .delete()
    .eq("id", id)
    .eq("business_id", business.id);

  if (error) console.error("[deleteCustomObligation]", error);
  refresh();
}
