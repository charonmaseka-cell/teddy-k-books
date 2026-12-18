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
- Tool and verified Nexus connection: Claude Code, launched through `nexus claude` (confirmed by Charon).
- Work completed:
  - `.env*` ignored before any other file; `.env.local` never staged.
  - Next.js 16.5.2 (App Router) + TypeScript + Tailwind v4 scaffold, cleaned landing page.
  - Supabase schema migration `0001_init.sql`: all section 7 tables, enums, indexes and row-level security on every table. Applied in Supabase; all 7 tables confirmed by Charon.
  - Supabase client helpers (`lib/supabase/`), email magic-link sign-in, auth callback route, session refresh + route guard in `proxy.ts`, sign-out. Sign-in confirmed working end to end by Charon.
  - Business profile onboarding at `/onboarding` (brief 4.1, with the corrections in `docs/RULE_NOTES.md`): legal structure and federal tax treatment asked separately with only valid combinations, conditional estimated-tax / employee / sales-tax questions; separate state of formation and state of operation; general-partnership "owned entirely by natural persons?" question; Texas franchise-tax questions (revenue threshold, date first subject to franchise tax or "I don't know") asked only of Texas taxable entities — an ordinary sole proprietorship and a natural-persons general partnership get no franchise/PIR/OIR. Rules live in pure `lib/onboarding/profile.ts`.
  - Migration `0002_constraints_and_invoice_details.sql` written but **not yet applied**: same-business composite foreign keys for `invoices.customer_id` and `expenses.linked_expense_id`, unique `owner_id` on `businesses`, `updated_at` trigger, invoice-PDF columns on `businesses`, and the new onboarding columns (`formation_state`, `gp_owned_by_natural_persons`, `tx_franchise_tax_start_date`, `tx_franchise_tax_start_unknown`; `state` renamed to `operating_state`).
  - `BRIEF.md` 6.5 and 6.7 updated to match `docs/RULE_NOTES.md`; `CLAUDE.md` now states that `BRIEF.md` wins for scope and plan and `docs/RULE_NOTES.md` wins for compliance rules.
  - Vitest added; 29 unit tests for the onboarding rules.
- Commit or pull request: commits on `main`, ending with "Add RULE_NOTES onboarding fields and sync docs". The local history was rebased onto the repository's existing ChatGPT setup commits so the earlier documentation was kept.
- Models shown in Nexus, or "not visible": visible in the Nexus status bar — routing through DeepSeek V4.1 Flash 1214 Ultrafast and DeepSeek V4.1 Flash 1017 Ultra-fast, 97% cache hit rate, about 920 tokens/sec.
- Measured timing, if recorded: not recorded.
- Observations:
  - Next.js 16 renamed `middleware` to `proxy`, and with Cache Components enabled any page reading cookies needs a `<Suspense>` boundary — the protected pages use that pattern.
  - The repository already contained planning docs and `docs/RULE_NOTES.md` (prepared with ChatGPT); those were merged, not overwritten.
- Checks run and results: `npm test` — 29/29 passed. `npm run lint` — clean. `npm run build` — succeeded. Route probes on the production server: `/dashboard` redirected to `/login?next=%2Fdashboard`, `/auth/callback` without a code redirected to `/login?error=link`.
- Remaining limitations: migration 0002 not applied; vision-model test on three receipts not done; Vercel not set up; no calendar, invoices, receipts or cash overview yet.

## 2026-12-16 — Day 2 build: compliance engine (federal + Texas)

- Date and timezone: 2026-12-16, SAST.
- Tool and verified Nexus connection: Claude Code through `nexus claude` (as on Day 1).
- Work completed:
  - Pure `lib/compliance/` module: `us-federal` and `us-tx` rules packs, each with its own holiday calendar and business-day rule (federal: IRC §7503 plus D.C. Emancipation Day; Texas: the federal legal holiday list without D.C. Emancipation Day, per the Comptroller due-dates page). Texas sales tax follows the operating state only.
  - Every rule carries `key`, `title`, `appliesWhen`, `dueDates(year)`, `sourceUrl`, `lastChecked`, `explanation`, `coverage`.
  - Payroll items marked `coverage: "partial"` with the four gaps listed explicitly and the payroll-provider label; BOI note exposed as a notice, not an obligation.
  - Follows `docs/RULE_NOTES.md` first: Texas taxable-entity status (ordinary sole prop and natural-persons general partnership get no franchise/PIR/OIR; single-member LLC under Schedule C is taxable), first annual report timing from the "date first subject" field with an unknown-date confirmation task, no inferred deposit schedule.
  - Owner-entered dates for states without a pack are returned unchanged, even on weekends.
  - 52 Vitest cases in `lib/compliance/compliance.test.ts` covering every BRIEF 6.7 case and the RULE_NOTES cases.
- Models shown in Nexus, or "not visible": not captured this session.
- Checks run and results: `npm test` — 81/81 passed (52 compliance, 29 onboarding). `npm run lint` — clean. `npm run build` — succeeded.
- Remaining limitations: calendar UI not built yet; source URLs and holiday lists still need Charon's Wednesday spot-check against the IRS and Texas Comptroller pages.

## 2026-12-16 (later) — Design system, Home and calendar UI

- Date and timezone: 2026-12-16, SAST.
- Tool and verified Nexus connection: Claude Code through `nexus claude`.
- Work completed:
  - Applied the mockup design: teal/cream/mint/amber tokens, SVG logo (teal-on-light and white-on-teal), teal sidebar shell, serif display headings, Home page (cash panel, invoices table, Coming up from the compliance engine, receipt review slide-over), placeholder Invoices/Expenses/Settings pages.
  - Calendar page: obligations by month with source links, checked dates, explanations, done ticks, date overrides, payroll partial-coverage banner, BOI note, unresolved tasks, and owner-entered deadlines for other states (migration `0004_custom_obligations.sql`).
  - Compliance fixes: Texas sales tax follows the operating state only; Texas business-day rule uses federal legal holidays without D.C. Emancipation Day.
  - Shell made static with Suspense skeletons around the session-dependent sidebar slots; receipt panel became a slide-over; source URLs only rendered/saved as links when http(s); onboarding moved onto the design tokens.
- Models shown in Nexus, or "not visible": Nexus Auto routed the calendar step to **Kimi K3.1 Pro Ultra-fast** (~$2.04); routine steps stayed on **DeepSeek V4.1 Flash** (98% cache).
- Checks run and results: `npm test` — 88/88 passed. `npm run lint` — clean. `npm run build` — succeeded, all signed-in routes partially prerendered with Suspense.
- Remaining limitations: invoices, receipt capture, cash overview wiring and Vercel deployment still to come.

## 2026-12-18 — Receipt storage, expense edit/delete

- Date and timezone: 2026-12-18 (SAST).
- Tool and verified Nexus connection: Claude Code. Nexus model routing for this session was not visible in the captured output, so it is recorded as unknown.
- Runtime model note: the **app** calls Fireworks at runtime with a **Fireworks service account key** and `FIREWORKS_VISION_MODEL=accounts/fireworks/models/glm-5p3-flash` (GLM 5.3 Flash) for receipt extraction. This is separate from the **Nexus pass** used to build the app; Nexus-plan keys cannot call that model directly. Confirmed end to end by Charon on 2026-12-18 after renaming the app key to `TKB_FIREWORKS_API_KEY` (commit `518fbff`).
- Work completed:
  - `/expenses`: Edit (slide-over form for date, vendor, amount, category) and Delete with an inline confirm step; deleting also removes the stored receipt image.
  - Confirmed the invoice PDF fixes from commit `7c58a5b` are in place: From block from Settings, customer-only Bill to, payment instructions, and live payments / Paid / Balance due on every download.
  - Migration `0005_receipts_storage.sql`: `expenses.receipt_path`, a private `receipts` bucket, and owner-only `storage.objects` policies keyed on `<business_id>/…` object paths. Applied by Charon without storage grant statements — Supabase manages the privileges on `storage.objects` and the `postgres` role cannot alter them — so the file was updated to match exactly what ran.
  - Confirm now uploads the receipt image to the private bucket; `/expenses/:id/receipt` checks ownership and redirects to a 60-second signed URL, linked as "View receipt" on `/expenses`. Server action body limit raised to 12 MB for 10 MB receipt images.
  - Cash overview (`lib/cash.ts`, tested): tax set-aside is $0.00 — never negative — when cash surplus is zero or negative, with the "No set-aside suggested from this period's cash surplus." note; Cash out excludes expenses linked to another expense ("same expense, link them" counts once).
  - Deadline grouping (`lib/compliance/grouping.ts`, tested): Home "Coming up" and `/calendar` both split into "Overdue" (past due, not done, last 30 days) and "Coming up" (today onwards); a future date can never appear under Overdue.
  - Demo receipt images added under `docs/demo/receipts/` (three fictional receipts).
- Models shown in Nexus, or "not visible": not visible in the captured output.
- Checks run and results: `npm run lint` — clean. `tsc --noEmit` — clean. `npm run build` — succeeded. `npm test` — 141/141 passed.
- Remaining limitations: receipts saved before migration 0005 have no image in storage. Live upload/view not tested from this session.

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
