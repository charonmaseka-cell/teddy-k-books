import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Privileged Supabase client (service role) for webhook processing, where
 * there is no signed-in user. Server-only; never import from client code.
 * Callers must still scope every query to the business resolved from the
 * verified sender — this client does not bypass ownership checks by design.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY for webhook processing.",
    );
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type AdminClient = ReturnType<typeof createAdminClient>;
