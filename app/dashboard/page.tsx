import { redirect } from "next/navigation";
import { Suspense } from "react";
import { signOut } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Dashboard · Teddy K Books" };

async function DashboardContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  return (
    <div className="w-full max-w-2xl">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <form action={signOut}>
          <button
            type="submit"
            className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-50"
          >
            Sign out
          </button>
        </form>
      </div>
      <p className="mt-4 text-sm text-zinc-600">
        Signed in as <strong>{user.email}</strong>.
      </p>
      <p className="mt-2 text-sm text-zinc-600">
        Your deadline calendar and cash overview will appear here once your
        business profile is set up.
      </p>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <main className="flex flex-1 flex-col items-center px-6 py-16">
      <Suspense fallback={<div className="h-40 w-full max-w-2xl" />}>
        <DashboardContent />
      </Suspense>
    </main>
  );
}
