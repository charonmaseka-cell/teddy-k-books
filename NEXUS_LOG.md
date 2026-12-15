# Nexus build log

Developer: Charon Maseka  
Track: Startup  
Model option: Nexus Auto (open + closed models)

## 2026-12-15 — Repository setup

- Created a private repository with an initial README and MIT licence.
- Added the build brief, engineering context, source-check notes, environment template and secret-file exclusions.
- Documentation and configuration were prepared with ChatGPT using the GitHub integration.
- No application implementation or automated tests were completed in this setup.
- A Nexus connection has not been verified for this work. This entry is not Nexus usage evidence.
- Vercel and Supabase setup are pending.

## 2026-12-15 (evening) — Day 1 build: foundations, auth, onboarding

- Date and timezone: 2026-12-15, SAST (work continued past midnight into 2026-12-16 SAST).
- Tool and verified Nexus connection: Claude Code. Whether this session was launched through Nexus and which models Nexus Auto routed to were not visible from inside the session — Charon to confirm from the Nexus dashboard.
- Work completed:
  - `.env*` ignored before any other file; `.env.local` never staged.
  - Next.js 16.5.2 (App Router) + TypeScript + Tailwind v4 scaffold, cleaned landing page.
  - Supabase schema migration `0001_init.sql`: all section 7 tables, enums, indexes and row-level security on every table. Applied in Supabase; all 7 tables confirmed by Charon.
  - Supabase client helpers (`lib/supabase/`), email magic-link sign-in, auth callback route, session refresh + route guard in `proxy.ts`, sign-out. Sign-in confirmed working end to end by Charon.
  - Business profile onboarding at `/onboarding` (brief 4.1): legal structure and federal tax treatment asked separately with only valid combinations, conditional estimated-tax / employee / sales-tax / Texas-threshold questions. Rules live in pure `lib/onboarding/profile.ts`.
  - Migration `0002_constraints_and_invoice_details.sql` written but **not yet applied**: same-business composite foreign keys for `invoices.customer_id` and `expenses.linked_expense_id`, unique `owner_id` on `businesses`, `updated_at` trigger, invoice-PDF columns on `businesses`.
  - Vitest added; 15 unit tests for the onboarding rules.
- Commit or pull request: six commits on `main`, ending with "Add migration 0002…". The local history was rebased onto the repository's existing ChatGPT setup commits so the earlier documentation was kept.
- Models shown in Nexus, or "not visible": not visible from the session — to be filled in from the Nexus dashboard.
- Measured timing, if recorded: not recorded.
- Observations:
  - Next.js 16 renamed `middleware` to `proxy`, and with Cache Components enabled any page reading cookies needs a `<Suspense>` boundary — the protected pages use that pattern.
  - The repository already contained planning docs and `docs/RULE_NOTES.md` (prepared with ChatGPT); those were merged, not overwritten.
- Checks run and results: `npm test` — 15/15 passed. `npm run lint` — clean. `npm run build` — succeeded. Route probes on the production server: `/dashboard` redirected to `/login?next=%2Fdashboard`, `/auth/callback` without a code redirected to `/login?error=link`.
- Remaining limitations: migration 0002 not applied; vision-model test on three receipts not done; Vercel not set up; no calendar, invoices, receipts or cash overview yet.

## Build session record

Add an entry after each actual Nexus session:

- Date and timezone:
- Tool and verified Nexus connection:
- Work completed:
- Commit or pull request:
- Models shown in Nexus, or "not visible":
- Measured timing, if recorded:
- Observations:
- Checks run and results:
- Remaining limitations:

Private dashboard screenshots, account information and usage evidence stay outside the repository. Only measured results are recorded as measurements.
