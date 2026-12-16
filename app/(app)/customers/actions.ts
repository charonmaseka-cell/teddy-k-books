"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type CustomerFormState = { message: string | null };

export async function saveCustomer(
  _prev: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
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

  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();

  if (!name) return { message: "Enter the customer's name." };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { message: "Enter a valid email address, or leave it blank." };
  }

  const values = { name, email: email || null, address: address || null };

  const { error } = id
    ? await supabase
        .from("customers")
        .update(values)
        .eq("id", id)
        .eq("business_id", business.id)
    : await supabase
        .from("customers")
        .insert({ ...values, business_id: business.id });

  if (error) {
    console.error("[saveCustomer]", error);
    return {
      message:
        process.env.NODE_ENV !== "production"
          ? `Couldn't save the customer. (dev: ${error.code} ${error.message})`
          : "Couldn't save the customer. Please try again.",
    };
  }

  revalidatePath("/customers");
  revalidatePath("/invoices");
  return { message: null };
}
