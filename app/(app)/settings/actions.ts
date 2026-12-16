"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type SettingsFormState = { message: string | null; saved: boolean };

/** Business details that appear on invoice PDFs. */
export async function saveInvoiceDetails(
  _prev: SettingsFormState,
  formData: FormData,
): Promise<SettingsFormState> {
  const supabase = await createClient();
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

  const address = String(formData.get("address") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const paymentInstructions = String(formData.get("payment_instructions") ?? "").trim();

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { message: "Enter a valid email address, or leave it blank.", saved: false };
  }

  const { error } = await supabase
    .from("businesses")
    .update({
      address: address || null,
      email: email || null,
      payment_instructions: paymentInstructions || null,
    })
    .eq("id", business.id);

  if (error) {
    console.error("[saveInvoiceDetails]", error);
    return {
      message:
        process.env.NODE_ENV !== "production"
          ? `Couldn't save. (dev: ${error.code} ${error.message})`
          : "Couldn't save. Please try again.",
      saved: false,
    };
  }

  revalidatePath("/settings");
  return { message: null, saved: true };
}
