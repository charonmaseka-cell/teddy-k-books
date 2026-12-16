"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/auth/actions";
import {
  CalendarIcon,
  ChevronDownIcon,
  HomeIcon,
  InvoiceIcon,
  ReceiptIcon,
  SettingsIcon,
} from "./icons";
import { Logo } from "./logo";

const NAV = [
  { href: "/dashboard", label: "Home", Icon: HomeIcon },
  { href: "/invoices", label: "Invoices", Icon: InvoiceIcon },
  { href: "/expenses", label: "Expenses", Icon: ReceiptIcon },
  { href: "/calendar", label: "Calendar", Icon: CalendarIcon },
  { href: "/settings", label: "Settings", Icon: SettingsIcon },
];

export function AppShell({
  businessName,
  userEmail,
  children,
}: {
  businessName: string | null;
  userEmail: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <a
        href="#main"
        className="absolute left-3 top-3 z-50 -translate-y-24 rounded bg-amber px-3 py-2 text-sm font-medium text-ink transition-transform focus:translate-y-0"
      >
        Skip to content
      </a>

      <aside className="w-full shrink-0 bg-teal text-white lg:min-h-screen lg:w-64">
        <div className="flex flex-col gap-6 px-6 py-7">
          <Link href="/dashboard" aria-label="Teddy K Books home">
            <Logo variant="onDark" />
          </Link>

          <hr className="border-white/25" />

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

          <nav aria-label="Main">
            <ul className="flex flex-col gap-1.5">
              {NAV.map(({ href, label, Icon }) => {
                const active =
                  pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium transition-colors ${
                        active
                          ? "bg-mint text-teal"
                          : "text-mint hover:bg-teal-dark hover:text-white"
                      }`}
                    >
                      <Icon className="h-5 w-5 shrink-0" />
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>

        <div className="mt-2 border-t border-white/15 px-6 py-5 text-sm">
          <p className="truncate text-white/70" title={userEmail}>
            {userEmail}
          </p>
          <form action={signOut} className="mt-3">
            <button
              type="submit"
              className="rounded-md border border-white/30 px-3 py-1.5 text-sm text-white hover:bg-teal-dark"
            >
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <main id="main" className="flex-1 px-6 py-8 lg:px-10 lg:py-10">
        {children}
      </main>
    </div>
  );
}
