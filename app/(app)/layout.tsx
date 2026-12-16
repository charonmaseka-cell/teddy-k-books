import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";

async function ShellWithAuth({ children }: { children: React.ReactNode }) {
  // Signed-in shell: request-time only (cookies), inside a Suspense boundary.
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: business } = await supabase
    .from("businesses")
    .select("name")
    .eq("owner_id", user.id)
    .maybeSingle();

  return (
    <AppShell businessName={business?.name ?? null} userEmail={user.email ?? ""}>
      {children}
    </AppShell>
  );
}

/** Signed-in app shell: teal sidebar, cream page, serif display headings. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 flex-col lg:flex-row">
          <div className="w-full bg-teal lg:min-h-screen lg:w-64" />
          <div className="flex-1 px-6 py-8 lg:px-10 lg:py-10">
            <div className="rounded-lg bg-mint p-6 text-sm text-teal">Loading…</div>
          </div>
        </div>
      }
    >
      <ShellWithAuth>{children}</ShellWithAuth>
    </Suspense>
  );
}
