"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarIcon,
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
  { href: "/pay-statements", label: "Pay statements", Icon: InvoiceIcon },
  { href: "/calendar", label: "Calendar", Icon: CalendarIcon },
  { href: "/settings", label: "Settings", Icon: SettingsIcon },
];

/**
 * Static shell chrome. Session-dependent pieces (business switcher, user
 * menu) arrive as server-rendered slots already wrapped in <Suspense>, so
 * this shell renders instantly.
 */
export function AppShell({
  businessSlot,
  userSlot,
  showPayStatements = false,
  children,
}: {
  businessSlot: React.ReactNode;
  userSlot: React.ReactNode;
  showPayStatements?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const nav = showPayStatements
    ? NAV
    : NAV.filter((item) => item.href !== "/pay-statements");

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

          {businessSlot}

          <nav aria-label="Main">
            <ul className="flex flex-col gap-1.5">
              {nav.map(({ href, label, Icon }) => {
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
          {userSlot}
        </div>
      </aside>

      <main id="main" className="flex-1 px-6 py-8 lg:px-10 lg:py-10">
        {children}
      </main>
    </div>
  );
}
