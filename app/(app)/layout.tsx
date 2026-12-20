import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppShell } from "@/components/app-shell";
import { ChevronDownIcon } from "@/components/icons";
import { signOut } from "@/app/auth/actions";
import { payStatementsEnabled } from "@/lib/features";
import { createClient } from "@/lib/supabase/server";

/**
 * Session-dependent parts of the sidebar. Each awaits `connection()` inside
 * its own <Suspense> boundary, so the layout's static shell (sidebar chrome,
 * nav, page content) renders immediately and these stream in.
 */
async function BusinessSwitcher() {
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

  const businessName = business?.name ?? null;

  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded px-1 py-1.5 font-medium">
        <span className="truncate">{businessName ?? "Your business"}</span>
        <ChevronDownIcon className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-2 rounded bg-teal-dark p-3 text-sm text-mint">
        {businessName ?? "No business profile yet."}
        <p className="mt-1 text-xs text-white/70">
          One business per account for now.
        </p>
      </div>
    </details>
  );
}

async function UserMenu() {
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return (
    <>
      <p className="truncate text-white/70" title={user.email ?? ""}>
        {user.email}
      </p>
      <form action={signOut} className="mt-3">
        <button
          type="submit"
          className="rounded-md border border-white/30 px-3 py-1.5 text-sm text-white hover:bg-teal-dark"
        >
          Sign out
        </button>
      </form>
    </>
  );
}

function BarSkeleton({ className }: { className: string }) {
  return (
    <div
      aria-hidden
      className={`animate-pulse rounded bg-white/15 motion-reduce:animate-none ${className}`}
    />
  );
}

/**
 * Reads the feature flags per request after `connection()`, so a build made
 * with a flag off cannot bake a sidebar without that navigation item.
 */
async function AppShellWithFlags({ children }: { children: React.ReactNode }) {
  await connection();
  return (
    <AppShell
      showPayStatements={payStatementsEnabled()}
      businessSlot={
        <Suspense
          fallback={
            <div className="px-1 py-1.5">
              <BarSkeleton className="h-6 w-32" />
            </div>
          }
        >
          <BusinessSwitcher />
        </Suspense>
      }
      userSlot={
        <Suspense
          fallback={
            <>
              <BarSkeleton className="h-4 w-40" />
              <BarSkeleton className="mt-3 h-8 w-20" />
            </>
          }
        >
          <UserMenu />
        </Suspense>
      }
    >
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
      <AppShellWithFlags>{children}</AppShellWithFlags>
    </Suspense>
  );
}
