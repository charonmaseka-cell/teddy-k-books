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

## 2026-12-18 (later) — WhatsApp receipt capture, invoice email approval, pay statements

- Date and timezone: 2026-12-18 (SAST).
- Tool and verified Nexus connection: Claude Code in a normal coding session. The Fireworks Nexus connection was not verified during this session and no Nexus model routing was observed, so routing, timings and spend are recorded as unknown. This entry is not Nexus usage evidence.
- Work completed (approved scope additions, brief 4.6):
  - Documentation: `BRIEF.md` / `docs/BUILD_BRIEF.md` section 4.6, `CLAUDE.md`, `AGENTS.md`, `README.md` (WhatsApp and email setup steps) and `.env.example` (Twilio and Resend placeholders, `TKB_FIREWORKS_API_KEY` and `FIREWORKS_VISION_MODEL` kept).
  - Dependencies added: `twilio` 6.4.1 and `resend` 6.49.0 (Node SDKs, server-only use).
  - **WhatsApp connection and receipt capture**: Settings → WhatsApp creates an expiring (10 min), single-use six-digit code for the owner's business; the owner sends `LINK <code>` from that number. One active business per linked number. Unknown senders get setup instructions with no business information. `POST /api/webhooks/twilio/whatsapp` validates `X-Twilio-Signature` against `TWILIO_WEBHOOK_URL` with the Twilio SDK, stores each message by unique Twilio MessageSid (repeated deliveries are acknowledged and ignored), returns empty TwiML immediately and processes afterwards via `after()`. Receipt photos are downloaded with type and size checks (https://api.twilio.com only), stored temporarily under `<business_id>/whatsapp-temp/`, extracted with the existing Fireworks service (now also asking for currency), and returned as a private draft `R-001…` with `CORRECT`, `SAVE R-### [LINK|KEEP]` and `CANCEL R-###` commands. Drafts expire after 24 hours and their temp media is deleted. Unreadable amounts and non-USD currencies are never saved as USD expenses. Duplicate detection reuses the existing file-hash and similar-expense checks.
  - **Invoice email approval**: `Email invoice INV-0001 to Riverbend Cafe.` matches the invoice and saved customer (asks for clarification when missing or ambiguous), renders the exact PDF and stores draft `I-001…` with PDF SHA-256, recipient, subject and body. `SEND I-###` re-renders the PDF and only sends when the hash and recipient still match; any change supersedes the draft. `CANCEL I-###` discards it. Sending goes through Resend with the draft id as idempotency key and a unique `outbound_emails` row per draft; 4xx errors are `failed`, network/5xx outcomes are `uncertain` and never retried automatically; provider acceptance is `sent`, and `delivered` only comes from the signed Resend webhook (`/api/webhooks/resend`, Svix signature verified). Sending history is shown on the invoice page.
  - **Pay statements**: `/pay-statements` with manual entry (employee name/reference/email, period, payment date, gross and optional breakdown, hours and rate, labelled deductions, explicit "deduction list is complete" confirmation, optional YTD). Net pay = gross − deductions in integer cents; inconsistent totals are rejected. Draft PDF carries "Payroll figures supplied by the employer. Tax calculations are not performed by Teddy K Books." Web and WhatsApp (`Prepare <name>'s <month> pay statement from the saved payroll figures.`, `SEND P-###`, `CANCEL P-###`) email drafts use the same hash-bound approval and one-send rules. Generating or emailing never marks wages paid or adds an expense.
  - Migrations written, **not yet applied**: `0006_whatsapp.sql`, `0007_email_drafts.sql`, `0008_pay_statements.sql` (RLS on every table; grants to `authenticated` and `service_role`, never `anon`).
- Checks run and results: `npm test` — 212/212 passed (11 files), including new tests for command parsing, draft ownership/expiry/correction/duplicate handling, Twilio signature validation, approval/hash/recipient checks, repeated SEND, provider outcome classification, Svix verification, pay arithmetic, incomplete deductions, inconsistent totals and PDF rendering. `npm run lint` — clean. `npx tsc --noEmit` — clean. `npm run build` — succeeded.
- Mocked vs live: all of the above are unit/mocked checks. No live Twilio message, media download, Resend send or delivery webhook has been run — credentials are not configured in this session and network calls to those services were not made. The migrations have not been applied yet.
- Remaining limitations: live Twilio sandbox and Resend verification still to do; receipt media stays at its `whatsapp-temp/` path (inside the business folder) after saving; PDF receipts are still not supported; Vercel deployment pending.

## 2026-12-18 (deployment prep) — Vercel limits, hidden unfinished features

- Tool and verified Nexus connection: Claude Code in a normal coding session; no Nexus model routing observed (unknown).
- Work completed:
  - Feature switches (`lib/features.ts`): `TKB_ENABLE_WHATSAPP` and `TKB_ENABLE_PAY_STATEMENTS`, both off by default. While off, Settings → WhatsApp, the Twilio and Resend webhooks (404), invoice email history and `/pay-statements` (not-found) are hidden. The invoice detail page no longer queries `email_drafts`/`outbound_emails` unless WhatsApp is enabled, so production works without migrations 0006–0008.
  - Receipt upload for Vercel's 4.5 MB function body limit: the web panel resizes photos larger than 2.5 MB in the browser (max 1800 px, JPEG, quality steps) before upload; the server action rejects files over 2.5 MB and the server action body limit is 4.5 MB. The uploader copy now says "up to 10 MB original … resized in your browser to fit the 2.5 MB upload limit". The WhatsApp media path (server-side download, no function body limit) is unchanged at 10 MB.
- Checks run and results: `npm test` — 217/217 passed (new `image-limits` tests). `npx tsc --noEmit` — clean. `npm run lint` — clean. `npm run build` — succeeded. Local production server (`next start`): `/` and `/login` 200; `/dashboard` and `/onboarding` 307 → `/login?next=…`; `/invoices/:id/pdf` and `/expenses/:id/receipt` 307 → `/login`; `/pay-statements/new` 404; Twilio and Resend webhook POSTs 404 while hidden; `/pay-statements` streams the not-found boundary. Probe of https://teddy-k-books.vercel.app: `/` 200, `/dashboard` 307 → `/login?next=%2Fdashboard`, `/login` 200 (this is the previously deployed build).
- Not verified here: no Vercel CLI session or token in this environment, so the new build has not been deployed by this session; live receipt extraction and signed-in PDF download were not exercised against production. Vercel env vars and a redeploy are still required (listed in README).

## 2026-12-19 — Meta WhatsApp Cloud API as a selectable provider

- Date and timezone: 2026-12-19 (SAST).
- Tool and verified Nexus connection: Claude Code in a normal coding session; no Nexus model routing observed, so routing, timings and spend are unknown. This entry is not Nexus usage evidence.
- Work completed:
  - New webhook `app/api/webhooks/meta/whatsapp/route.ts`. GET: echoes `hub.challenge` as plain text only when `hub.mode=subscribe` and `hub.verify_token` matches `META_WEBHOOK_VERIFY_TOKEN` (timing-safe compare), otherwise 403; 503 when the token is unset; 404 while `TKB_ENABLE_WHATSAPP` is not `"true"`. POST: validates `X-Hub-Signature-256` (HMAC-SHA256 of the raw body with `META_APP_SECRET`) before parsing, refuses when unset; stores each inbound message by unique Meta message id (`meta_message_id`, repeated deliveries insert nothing); records delivery statuses (`sent`/`delivered`/`read`/`failed`) in `whatsapp_message_statuses` and advances the reply status on the inbound message without downgrading; acknowledges with `EVENT_RECEIVED` and runs the existing owner-linked receipt and approval workflows via `after()`.
  - Meta client `lib/whatsapp/meta.ts` (server-only): Graph API text replies via `META_WHATSAPP_PHONE_NUMBER_ID` + `META_WHATSAPP_ACCESS_TOKEN`; authenticated media download (`GET /{media-id}` then the Meta-hosted URL, restricted to `https` hosts under `fbsbx.com`/`facebook.com`, type and 10 MB size checks). Pure helpers in `lib/whatsapp/meta-signature.ts`, `meta-payload.ts`, `provider-select.ts`; status handling in `lib/whatsapp/meta-status.ts`.
  - Provider selection: `WHATSAPP_PROVIDER=twilio|meta` (auto: Twilio when configured, otherwise Meta). `lib/whatsapp/provider.ts` routes sending and media download; the processor passes the provider the message arrived on. Twilio integration, its webhook and its media path are unchanged; the Settings sandbox number only shows when Twilio is the active provider.
  - Migration `0009_meta_whatsapp.sql` written, **not yet applied**: nullable `twilio_message_sid`, `provider`, unique `meta_message_id`, `reply_message_id`, `reply_status` on `whatsapp_messages`; new `whatsapp_message_statuses` table with RLS (owner select via their business's messages) and grants to `authenticated` and `service_role`, never `anon`.
  - `.env.example`: `WHATSAPP_PROVIDER`, `META_WEBHOOK_VERIFY_TOKEN`, `META_APP_SECRET`, `META_WHATSAPP_ACCESS_TOKEN`, `META_WHATSAPP_PHONE_NUMBER_ID`, optional `META_GRAPH_API_VERSION` (default `v23.0`). A random 32-byte verify token was generated locally into `.env.local` (never printed or committed); the other Meta values are empty placeholders for the owner to fill.
  - Docs: `README.md` (Meta provider setup, webhook subscription, Vercel variables, migration 0009), `CLAUDE.md`, `AGENTS.md`.
- Checks run and results: `npm test` — 230/230 passed (new `lib/whatsapp/meta.test.ts`: handshake, signature, payload parsing, status progression, media URL allowlist, provider selection). `npx tsc --noEmit` — clean. `npm run lint` — clean. `npm run build` — succeeded; `/api/webhooks/meta/whatsapp` listed as a dynamic route. Local production server probes: with the feature flag off, GET and POST return 404; with `TKB_ENABLE_WHATSAPP=true` and dummy Meta credentials, GET with the real verify token returns the challenge as `text/plain` 200, wrong token and wrong mode return 403, POST with a valid signature and no events returns `EVENT_RECEIVED` 200, missing or tampered signature returns 403, and a status-only event reached the database layer (logged `PGRST205` because migration 0009 is not applied yet; still acknowledged 200).
- Mocked vs live: all Meta HTTP calls (send, media lookup/download) are unit-tested only with pure helpers; no live Meta request was made. Webhook verification and signature checks were exercised against the local production server with dummy credentials. Migration 0009 has not been applied, and the hosted Supabase project cannot store Meta messages or statuses until it is.
- Remaining limitations: live Meta send/receive requires the owner's App Secret, access token and phone number id in Vercel plus the webhook subscription in the Meta app dashboard; free-form replies only deliver inside Meta's 24-hour customer service window (no template messages); Twilio and Meta status webhooks are not both wired to a status table (Twilio delivery statuses remain unhandled); the new build has not been deployed from this session.

## 2026-12-20 — Twilio removed; Meta WhatsApp Cloud API is the only provider

- Date and timezone: 2026-12-20 (SAST).
- Tool and verified Nexus connection: Claude Code in a normal coding session; no Nexus model routing observed, so routing, timings and spend are unknown. This entry is not Nexus usage evidence.
- Work completed:
  - Removed Twilio: `app/api/webhooks/twilio/whatsapp/route.ts`, `lib/whatsapp/twilio.ts`, `lib/whatsapp/signature.ts`, `lib/whatsapp/provider.ts`, `lib/whatsapp/provider-select.ts`, `lib/whatsapp/limits.ts`, the `twilio` npm dependency and its lockfile entries, the Twilio signature tests, the provider-selection tests, the `TWILIO_*` and `WHATSAPP_PROVIDER` variables in `.env.example` and the local env, and Twilio/sandbox UI copy in Settings → WhatsApp.
  - Processor now calls the Meta client directly (`lib/whatsapp/meta.ts`): `sendMetaWhatsAppMessage` for replies, `downloadMetaMedia` for receipt images. Inbound media carries only the Meta media id. Replies record `reply_message_id`/`reply_status` so the Meta status webhook can advance delivery state.
  - Webhook `app/api/webhooks/meta/whatsapp/route.ts` unchanged in behaviour; its deduplication upsert now writes `provider_message_id` (Meta `wamid`) instead of the transitional `meta_message_id`.
  - Forward migration `0010_meta_only_whatsapp.sql` written, **not yet applied**: adds `provider_message_id`, backfills it from `coalesce(meta_message_id, twilio_message_sid)` so existing rows and dedup values are kept, makes it not null and unique, drops the Twilio-specific `twilio_message_sid` and the transitional `meta_message_id`, and sets the `provider` default to `meta`. Earlier migrations `0001`–`0009` and earlier log entries are unchanged.
  - Docs updated for Meta-only: `CLAUDE.md`, `AGENTS.md`, `README.md` (setup, Vercel variables, migrations), `BRIEF.md` and `docs/BUILD_BRIEF.md` section 4.6. The locally generated `META_WEBHOOK_VERIFY_TOKEN` in `.env.local` was kept; the other three `META_*` values remain empty placeholders.
- Checks run and results: `npm test` — 226/226 passed (13 files; 4 Twilio/provider-select tests removed, 2 Meta dedup/media tests added). `npx tsc --noEmit` — clean (after `next build` regenerated route types). `npm run lint` — clean. `npm run build` — succeeded; `/api/webhooks/meta/whatsapp` and `/api/webhooks/resend` are the only webhooks. Local production server with the feature flag off: Meta GET and POST return 404; the removed `/api/webhooks/twilio/whatsapp` returns 404. A second local probe with the flag on and dummy Meta credentials (GET handshake and signature checks) was blocked by the session's auto-mode permission classifier, so it was not re-run this turn; the same GET/signature code path passed those probes on 2026-12-19.
- Mocked vs live: all Meta HTTP calls (send, media lookup/download) remain unit-tested only with pure helpers; no live Meta request was made. Migrations 0006–0010 are not applied to the hosted database yet, so inbound Meta messages and statuses cannot be stored until they are.
- Remaining limitations: live Meta send/receive still requires the owner's App Secret, access token and phone number id in Vercel, the webhook subscription in the Meta app dashboard and migrations 0006–0010 applied; free-form replies only deliver inside Meta's 24-hour customer service window (no template messages); the new build has not been deployed from this session.

## 2026-12-20 (later) — repair migration for the 0010 rerun failure

- Tool and verified Nexus connection: Claude Code in a normal coding session; no Nexus model routing observed (unknown). Not Nexus usage evidence.
- Problem: rerunning `0010_meta_only_whatsapp.sql` after its first successful run failed with `42703: column "twilio_message_sid" does not exist` because the backfill `coalesce(meta_message_id, twilio_message_sid)` referenced the legacy column unconditionally after it had been dropped.
- Work completed:
  - `supabase/migrations/0011_repair_provider_message_id.sql` (new forward repair) and a rewritten, rerunnable `0010_meta_only_whatsapp.sql` with the same guarded SQL: ensure Meta columns exist; detect which legacy columns (`meta_message_id`, `twilio_message_sid`) actually exist via `information_schema.columns` and backfill `provider_message_id` only from them with dynamic SQL (existing `provider_message_id` values never overwritten); abort with a clear exception if unresolved nulls or duplicate ids exist before enforcing constraints; set `provider` default `meta`; drop legacy columns with `drop column if exists`; create the unique `provider_message_id` index; re-assert check constraints; keep RLS, policy and grants on `whatsapp_messages`; create `whatsapp_message_statuses` with RLS, policy and grants if missing. The removed Twilio column is never recreated and no ids are invented.
  - README migration list updated (`0001`–`0011`).
- Checks run and results: migration SQL executed against an in-memory Postgres (PGlite 0.2.17) with a reconstructed minimal schema (`businesses`, 0006 `whatsapp_messages` + RLS policy/grants, roles, `auth.uid()`): 143/143 checks passed across 8 states — original Twilio-era schema (0011 twice; corrected 0010 twice), 0009-applied, partial migration with null `provider_message_id`, partial migration with an existing `provider_message_id` (preserved), partial migration with legacy columns already dropped, fully migrated schema (0011 twice then 0010 twice), duplicate-id guard (raises, rows untouched) and unresolved-null guard (raises, row untouched). Checks covered row preservation, backfilled ids, provider values, dropped legacy columns, unique index, not-null, check constraints, RLS enabled, policy preserved, `authenticated` select-only, `service_role` all, no `anon` grant and the statuses table.
- Not tested: the hosted Supabase database itself. The live schema probe was blocked by the session's auto-mode permission classifier, so the hosted DB state was inferred from the pasted error (first run of 0010 already dropped `twilio_message_sid`). Running 0011 in the Supabase SQL Editor is still required.
- Remaining limitations: if the hosted table contains rows with no id or duplicate ids, 0011 stops with a message naming the count; those rows must be resolved manually.

## 2026-12-20 (documentation review) — deployment status and AI disclosure

- Tool: ChatGPT/Codex using the GitHub integration; documentation only. This review is not claimed as Nexus usage.
- Updated the README and engineering context to reflect the deployed app, distinguish implemented workflows from live-verified runs, and replace the outdated statement that Nexus development was only planned.
- Owner screenshots showed a Books sign-in email marked delivered in Resend and WhatsApp Settings generating a single-use link code. Earlier owner screenshots showed Meta's verified callback. These do not establish a complete inbound WhatsApp receipt or invoice-email run.
- The owner reported completing the `0011` hosted repair. No hosted database inspection was performed in this review.
- Preserved prior session entries and their unknown/unverified routing. No private Analytics → Usage or Savings evidence was reviewed here, and no additional sessions were reclassified.
- File-content review only; no application code or tests changed, no new test run, no full Git-history secret scan, and no repository-visibility change.

## 2026-12-20 (final demo freeze) — core web scope and repository review

- Owner decision: stop WhatsApp number/account onboarding and QR work; show the working web application. Retain Meta WhatsApp and pay-statement implementation as extensions awaiting live validation.
- Tool: ChatGPT/Codex with GitHub integration for review and documentation. Not claimed as Nexus usage. No application implementation or test development.
- Read-only source review confirmed the nonnegative set-aside, linked-duplicate cash exclusion, separated deadline groups, receipt review/confirmation and feature-gating logic.
- Public landing page loaded in the cloud browser. No authenticated production walkthrough or new automated test run was completed.
- Credential-pattern review: all 45 commits reachable from the only listed ref through `d4f3cd7`; 295 unique text blobs read with matching SHAs; no unresolved candidate findings. Six binary assets and unreachable/local history excluded. Not a Gitleaks run.
- Updated README, both brief copies and `docs/FINAL_REVIEW.md` with the freeze decision, scan scope, live-check limitations, recording sequence and corrected 06:59 SAST deadline.
- Production feature-flag changes, authenticated rehearsal, private Nexus proof, repository visibility and final submission still require completion/verification. No Vercel or account settings changed here.

## 2026-12-20 (release-readiness pass) — PDF-only web pay statements, WhatsApp hidden

- Date and timezone: 2026-12-20, 21:33–23:50 SAST.
- Tool and verified Nexus connection: Claude Code in a normal coding session. The `nexus` CLI is installed (`nexus --version` returned `v0.12.8`), but no Nexus model routing was used or observed in this session, so routing, timings and spend are unknown. This entry is not Nexus usage evidence and does not reclassify earlier sessions.
- Sync: pulled GitHub commits `d4f3cd7` and `388ea8b` (documentation/review only) with a clean working tree before editing; no uncommitted work was overwritten.
- Work completed:
  - Feature switches (`lib/features.ts`): added `TKB_ENABLE_PAY_STATEMENT_EMAIL` (default off). `TKB_ENABLE_PAY_STATEMENTS` remains independent of WhatsApp. `.env.example` documents the demo configuration (`TKB_ENABLE_WHATSAPP=false`, `TKB_ENABLE_PAY_STATEMENTS=true`, `TKB_ENABLE_PAY_STATEMENT_EMAIL=false`); local `.env.local` set to the same values (not committed).
  - Pay-statement flow is PDF-only: the detail page hides the email section, does not query `email_drafts`/`outbound_emails` when email is disabled, and the new-statement page/form hide the employee email field. `preparePayStatementEmail`, `approveAndSendPayStatementEmail` and `cancelPayStatementEmail` call `notFound()` unless `TKB_ENABLE_PAY_STATEMENT_EMAIL=true`; `createPayStatement` ignores the email field when disabled. Removed WhatsApp SEND wording from the active flow; kept the email implementation for later.
  - Resend delivery webhook now requires `whatsappEnabled() || payStatementEmailEnabled()` (404 in the demo configuration) instead of being reachable whenever pay statements were on.
  - Pay-statement PDF carries a `DRAFT — employer-supplied figures` label; form placeholders use fictional demo values (DEMO-001, 2000.00, Demo deduction 300.00). Detail page statement status label is `Draft`.
  - Fixed the Home empty-invoice copy (now points to “New invoice” on the Invoices page instead of saying invoices/PDFs are planned).
  - Tests added: `lib/features.test.ts` (defaults off, exact lowercase `true`, demo configuration, independence of statement email from WhatsApp/pay statements); `lib/payroll/pay-actions.test.ts` (all three email actions blocked with `notFound` when email is off or pay statements are off, no PDF/send call); demo arithmetic test (Alex Demo, DEMO-001, 2000.00 − 300.00 = 1700.00, optional fields blank); PDF test data includes draft status.
  - Docs: README, `docs/FINAL_REVIEW.md` (demo candidate wording, hosted save → PDF check, 01:00 SAST timebox, database table check, Books-only configuration and removal after judging, recording sequence) and `CLAUDE.md` feature-switch section.
- Checks run and results: `npm test` — 237/237 passed (15 files). `npx tsc --noEmit` — clean. `npm run lint` — clean. `npm run build` — succeeded. Local production server with the demo flags: `/` 200, `/login` 200; `/dashboard` 307 → `/login?next=%2Fdashboard`; `/pay-statements`, `/pay-statements/new` and `/pay-statements/[id]` stream a 307 redirect to `/login`; `/pay-statements/[id]/pdf` 307 → `/login`; Meta webhook GET/POST 404; removed Twilio route 404; Resend webhook POST 404 after the gating change (before it, 503). Credential-pattern scan: all reachable refs/commits (46 commits, 306 distinct blobs: 300 text, 6 binary skipped) plus 137 tracked working-tree files — 0 findings; a looser newline-tolerant assignment rule matched 19 empty `.env.example` placeholders (no credentials). Final documentation commit re-scanned after commit.
- Not verified here: hosted Supabase schema (the read-only probe was blocked by the session's auto-mode permission classifier, so the presence of `payroll_employees`, `pay_statements`, `pay_statement_lines` is unconfirmed), hosted sign-in and the hosted pay-statement save → PDF path, receipt extraction against the live Fireworks service, hosted invoice PDF download, and Vercel settings/redeployment (no Vercel CLI session). Production must keep `TKB_ENABLE_PAY_STATEMENTS` off until the hosted check passes; if not verified by 01:00 SAST the owner should set it `false` and leave pay statements out of the demo.
- Remaining limitations: web pay statements are a demo candidate pending the hosted save → PDF check; WhatsApp and document-email delivery remain outside the live demo; the new build has not been deployed from this session.

## 2026-12-20 (evidence update) — Nexus dashboard usage confirmed

- Source: Nexus dashboard, Analytics → Usage, account `charonmaseka-711n39h`, last 14 days, reviewed 20 December 2026 (owner-reported).
- Dashboard-confirmed usage: **15, 16, 17, 18 and 20 December 2026**, **88.78M tokens total**, with models `deepseek-v4p1-flash-1214`, `deepseek-v4p1-flash-1017`, `kimi-k3p1-pro`, `glm-5p3-flash` and `gpt-6-luna` (closed).
- Scope and limits: this is aggregate account usage for those dates. The dashboard view did not attribute models or tokens to individual sessions, so no per-session routing, timings or spend are added and earlier entries are not reclassified; unknown per-session routing remains unknown.
- Documentation update only; no code or tests changed. Raw screenshots and account details beyond the account identifier stay outside the repository.

## 2026-12-21 (SAST) — production pay-statement 404 investigation and prerender fix

- Date and timezone: 2026-12-21, SAST (early morning).
- Tool and verified Nexus connection: Claude Code in a normal coding session. `nexus status` reported signed in (account `charonmaseka-711n39h`), Claude Code harness on, stored key present; no Nexus model routing was used or observed, so routing, timings and spend are unknown. This entry is not Nexus usage evidence.
- Sync: working tree clean at `88c8910` (equal to `origin/main`); no uncommitted work was overwritten.
- Problem: the owner reported that signed-in `https://teddy-k-books.vercel.app/pay-statements` returned 404.
- Production probes (anonymous, 21 December 00:25–01:30 SAST):
  - `/pay-statements` → 200 with a streamed `NEXT_REDIRECT` to `/login` (flag read at runtime and on).
  - `/pay-statements/new` → cached static 404 (`NEXT_HTTP_ERROR_FALLBACK;404`, `X-Nextjs-Prerender: 1`, `X-Vercel-Cache: HIT`).
  - `/api/webhooks/resend` POST → 404 and `/api/webhooks/meta/whatsapp` GET → 404 (the deployed build includes the release-readiness gating from `b97a552` or later).
  - Conclusion: the live deployment was built without `TKB_ENABLE_PAY_STATEMENTS=true` at build time, so the prerendered `/pay-statements/new` page baked a 404 and the prerendered sidebar baked no “Pay statements” item.
- Root cause (application): with `cacheComponents: true`, `app/(app)/pay-statements/new/page.tsx` and `app/(app)/layout.tsx` read the feature flags synchronously outside `connection()`, so both were prerendered with the build-time flag value.
- Fix: `new/page.tsx` now checks the flags inside an async content component after `await connection()` (wrapped in `<Suspense>`); `app/(app)/layout.tsx` renders the shell from an async `AppShellWithFlags` component that awaits `connection()` before reading `payStatementsEnabled()`. The flags stay explicit and default off.
- Checks run and results:
  - `npm run lint` — clean. `npx tsc --noEmit` — clean. `npm test` — 237/237 passed (15 files).
  - `npm run build` with `TKB_ENABLE_PAY_STATEMENTS=false TKB_ENABLE_WHATSAPP=false TKB_ENABLE_PAY_STATEMENT_EMAIL=false` — succeeded; `/pay-statements/new` now builds as Partial Prerender instead of a static route.
  - Local production server from that flags-off build, started with `TKB_ENABLE_PAY_STATEMENTS=true`: `/pay-statements`, `/pay-statements/new` and `/pay-statements/[id]` stream the `/login` redirect (no baked 404), `/pay-statements/[id]/pdf` returns 307 to `/login`, and the streamed sidebar contains the `/pay-statements` link.
  - Same build started with `TKB_ENABLE_PAY_STATEMENTS=false`: `/pay-statements` and `/pay-statements/new` stream the not-found fallback and the sidebar omits the link.
  - Normal `npm run build` with the local demo flags — succeeded.
- Hosted database prerequisites: a read-only REST probe with the anon key returned `401` / `42501 permission denied` for `payroll_employees`, `pay_statements` and `pay_statement_lines` — the three tables from `0008` exist and carry no `anon` grant. A service-role probe was blocked by the session's auto-mode permission classifier and was not worked around, so hosted RLS policy and `authenticated`/`service_role` grant state was not directly inspected. Local `.env.local` has `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` set (names only checked, no values printed); Vercel environment values could not be read.
- After pushing the fix (`70eff82`), production changed within about 15 seconds (the Vercel project is connected to GitHub and auto-deploys `main`). The new streamed fallback text “Loading new pay statement” confirmed the new code is live; `/pay-statements`, `/pay-statements/new` and `/pay-statements/[id]` all streamed the not-found fallback, `/pay-statements/[id]/pdf` returned 404 and the sidebar had no `/pay-statements` link. Earlier anonymous probes had shown a `/login` redirect on `/pay-statements`, but that redirect comes from the layout's session slot, not from the page flag, so it was not evidence that the flag was on.
- Conclusion: the live deployment now contains the independent web pay-statement code (`70eff82`), but `TKB_ENABLE_PAY_STATEMENTS` is not `"true"` in the Vercel Production runtime environment (the other two flags cannot be read from outside; WhatsApp and Resend webhooks return 404, consistent with `TKB_ENABLE_WHATSAPP=false` and `TKB_ENABLE_PAY_STATEMENT_EMAIL=false`).
- Not verified here: Vercel project settings, the three Production flag values and the exact deployed commit SHA — no Vercel CLI is installed, no Vercel token or CLI config exists in this environment and the Chrome extension tools are not available in this session. The authenticated production create → save → PDF flow was therefore not run (no sign-in session). The feature is not reported as live on production until the owner sets the flags and redeploys.

## 2026-12-21 (SAST) — Home dashboard visual refresh

- Date and timezone: 2026-12-21, SAST.
- Tool and verified Nexus connection: Claude Code in a normal coding session. `nexus status` reported signed in (account `charonmaseka-711n39h`), Claude Code harness on, stored key present; no Nexus model routing was used or observed, so routing, timings and spend are unknown. This entry is not Nexus usage evidence.
- Sync: working tree clean at `4179a62` before editing.
- Work completed (Home dashboard only — `components/home-dashboard.tsx`):
  - Home-scoped palette using arbitrary Tailwind values, no global token changes: background `#F3F7F0`, cards `#FCFDF9`, main green `#174A38`, sage `#DFEBDD`, borders `#DCE5DA`, text `#17352B`. The wrapper bleeds over the shell's main padding (`-mx`/`-my` + matching padding) so the pale ivory background fills the Home area only.
  - Compact “Your books, at a glance” heading with Capture receipt and New invoice kept beside it.
  - Cash strip replaced by three cards: Cash in (warm white), Cash out (warm white), Cash surplus (deep green with large white figures). Values still come from `computeCashSurplus`/`suggestSetAside`; negative signs come from the existing `formatMoney`.
  - Tax set-aside estimate moved into a compact sage-tinted strip below the cards; zero floor, explanatory message and disclaimer unchanged.
  - Desktop two-column layout: wider “Recent invoices” card (invoice #, customer, date, amount, status pill; invoice numbers now link to the existing `/invoices/[id]` detail page) and narrower “Deadlines” card separating Overdue and Coming up, with official source links, checked dates, CPA/payroll notes, due pills and the “View calendar” link. Same `generateObligations`/`splitDeadlines` data from `app/(app)/dashboard/page.tsx` (page unchanged).
  - Receipt capture slide-over unchanged: same button, ref, focus return and `ReceiptCapturePanel` mount; the panel is rendered outside the Home background wrapper.
  - Mobile: sections stack; the invoices table scrolls inside its own card (`overflow-x-auto`, card `min-w-0`); due pills stay compact (`self-start`); long amounts wrap.
- Checks run and results:
  - `npm run lint` — clean. `npx tsc --noEmit` — clean. `npm test` — 237/237 passed (15 files). `npm run build` — succeeded.
  - Temporary SSR smoke check (deleted before commit, not part of the suite): rendered `HomeDashboard` with React server rendering and asserted the heading, buttons, three cash cards, tax strip, invoice rows/links/pills, overdue and coming-up deadlines, source/checked labels, disclaimer and that a negative surplus renders `-$250.50` with a `$0.00` set-aside and empty states.
  - Static preview of the rendered component with the built CSS in headless Chrome: desktop 1366 px screenshot shows the three cards, strip and two-column layout with the ivory background filling the viewport; narrow 500 px screenshot shows stacked sections and compact due pills; `document.scrollWidth == clientWidth` at the narrowest headless width (489 px), i.e. no page-wide horizontal overflow. Headless Chrome enforces a ~500 px minimum window width, so a true 390 px screenshot was not taken.
- Not verified here: signed-in production Home (no sign-in session or browser-extension tools in this session), live receipt upload/extraction against Fireworks, and the hosted invoice detail pages. Anonymous production probes after deploy are recorded separately if run.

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
