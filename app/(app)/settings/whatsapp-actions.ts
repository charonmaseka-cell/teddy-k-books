"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { randomInt } from "node:crypto";
import { whatsappEnabled } from "@/lib/features";
import { createClient } from "@/lib/supabase/server";
import { normalizePhoneE164 } from "@/lib/whatsapp/commands";

const CODE_TTL_MINUTES = 10;

export type LinkCodeResult =
  | { ok: true; code: string; phone: string; expiresAt: string }
  | { ok: false; error: string };

async function getOwnedBusiness() {
  if (!whatsappEnabled()) notFound();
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
  return { supabase, business };
}

/** Create an expiring, single-use code for the signed-in owner's business. */
export async function createWhatsAppLinkCode(formData: FormData): Promise<LinkCodeResult> {
  const { supabase, business } = await getOwnedBusiness();
  const phone = normalizePhoneE164(String(formData.get("phone") ?? ""));
  if (!phone) {
    return {
      ok: false,
      error: "Enter your WhatsApp number in international format, e.g. +1 512 555 0100.",
    };
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const expiresAt = new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000).toISOString();

  // Supersede any earlier unused codes for this business and number.
  await supabase
    .from("whatsapp_link_codes")
    .delete()
    .eq("business_id", business.id)
    .is("used_at", null);

  const { error } = await supabase.from("whatsapp_link_codes").insert({
    business_id: business.id,
    phone_e164: phone,
    code,
    expires_at: expiresAt,
  });
  if (error) {
    console.error("[createWhatsAppLinkCode]", error);
    return {
      ok: false,
      error:
        process.env.NODE_ENV !== "production"
          ? `Couldn't create a code. (dev: ${error.code} ${error.message})`
          : "Couldn't create a code. Please try again.",
    };
  }
  revalidatePath("/settings");
  return { ok: true, code, phone, expiresAt };
}

/** Unlink the owner's WhatsApp number from their business. */
export async function unlinkWhatsApp(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  const { supabase, business } = await getOwnedBusiness();
  const id = String(formData.get("id") ?? "");
  if (!id) return { ok: false, error: "Link not found." };

  const { error } = await supabase
    .from("whatsapp_links")
    .update({ status: "revoked", revoked_at: new Date().toISOString() })
    .eq("id", id)
    .eq("business_id", business.id)
    .eq("status", "active");
  if (error) {
    console.error("[unlinkWhatsApp]", error);
    return { ok: false, error: "Couldn't unlink that number. Please try again." };
  }
  await supabase
    .from("whatsapp_link_codes")
    .delete()
    .eq("business_id", business.id)
    .is("used_at", null);
  revalidatePath("/settings");
  return { ok: true };
}
