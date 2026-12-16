import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { OnboardingForm } from "./onboarding-form";

export const metadata = { title: "Business profile · Teddy K Books" };

async function OnboardingGate() {
  // Auth-gated page: wait for the actual request before reading cookies or
  // the clock, so nothing here runs during prerendering.
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/onboarding");

  const { data: existing } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle();

  if (existing) redirect("/dashboard");

  return (
    <div className="w-full max-w-2xl">
      <h1 className="font-display text-4xl font-semibold text-teal">
        Set up your business
      </h1>
      <p className="mt-2 text-sm text-ink-muted">
        A few questions about how your business is set up. We use your answers
        to build your personal deadline calendar. You can change them later.
      </p>
      <div className="mt-8">
        <OnboardingForm />
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  return (
    <main className="flex flex-1 flex-col items-center px-6 py-12">
      <Suspense fallback={<div className="h-40 w-full max-w-2xl" />}>
        <OnboardingGate />
      </Suspense>
    </main>
  );
}
