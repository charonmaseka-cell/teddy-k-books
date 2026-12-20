# CLAUDE.md — Teddy K Books

Developer: Charon Maseka.

Project context and engineering conventions: [AGENTS.md](AGENTS.md).
Product specification: [docs/BUILD_BRIEF.md](docs/BUILD_BRIEF.md).
Verified rule corrections: [docs/RULE_NOTES.md](docs/RULE_NOTES.md).
Build session record: [NEXUS_LOG.md](NEXUS_LOG.md).

## Which file wins for what

- **Scope and plan** — `BRIEF.md` (same content as `docs/BUILD_BRIEF.md`): what we build, what is deferred or out, the day-by-day plan, data model, demo data, copy rules, video plan.
- **Compliance rules** — `docs/RULE_NOTES.md` is the authority: where it corrects a tax rule or test expectation in the brief (sections 6.x), `RULE_NOTES.md` wins. `BRIEF.md` 6.5 and 6.7 have been updated to match; if the two ever disagree again on a rule, implement `RULE_NOTES.md` and fix the brief.
- **Engineering conventions** — `AGENTS.md`.
- If scope and a rule note appear to conflict, ask Charon.

Application implementation runs through Fireworks Nexus with Nexus Auto; Codex review and tests use their own verified Nexus session.

## Rules that always apply

### Stack (fixed — ask before changing)

- Next.js (App Router) + TypeScript + Tailwind, deployed on Vercel.
- Supabase: Postgres, auth (email magic link), storage for receipts. Row-level security so each business sees only its own data.
- Fireworks API (OpenAI-compatible) for receipt extraction with an open-weight **vision-capable** model. Keep the model ID in one config value (`FIREWORKS_VISION_MODEL`). The app's API key is `TKB_FIREWORKS_API_KEY` — never `FIREWORKS_API_KEY`, which the Nexus CLI exports into the shell and which would override `.env.local`.
- PDF invoices and pay statements: `@react-pdf/renderer`, server-side.
- WhatsApp: Meta WhatsApp Cloud API via the Graph API over HTTPS (the only provider). Webhook at `/api/webhooks/meta/whatsapp`: GET handshake against `META_WEBHOOK_VERIFY_TOKEN`, POST `X-Hub-Signature-256` always validated against `META_APP_SECRET` on the raw body (never disabled for local testing — use an HTTPS tunnel such as ngrok). Sending and media downloads use `META_WHATSAPP_ACCESS_TOKEN` and `META_WHATSAPP_PHONE_NUMBER_ID`. Client in `lib/whatsapp/meta.ts`; linking, drafts, approvals and ownership checks are shared.
- Email: Resend (`resend` Node SDK) with a verified sender (`RESEND_FROM_EMAIL`) and server-only `RESEND_API_KEY`; delivery events arrive at `/api/webhooks/resend` signed with `RESEND_WEBHOOK_SECRET`.
- Tests: Vitest.
- Compliance engine lives in a pure `lib/compliance/` module: no database or UI code, fully unit tested.
- Propose changes freely, but **ask Charon before changing the stack**.

### Scope (MVP — ask before adding or removing)

Keep for submission:
- Business onboarding (brief 4.1) and a personalised deadline calendar (4.2).
- One fully checked state pack: **Texas**. Every other state is owner-entered dates.
- Invoices, PDF download and payment recording (4.3).
- Receipt photo → AI extraction → owner confirmation; nothing is saved unconfirmed (4.4).
- Cash overview ("Cash surplus", tax set-aside estimate) and upcoming tasks (4.5).
- Official source link, "last checked" date and a short written explanation for each deadline.
- Approved additions (18 Dec 2026, brief 4.6): WhatsApp receipt capture (owner sends a photo, reviews a draft, replies `SAVE R-014` / `CANCEL R-014`); WhatsApp invoice email preparation with explicit approval (`SEND I-014` / `CANCEL I-014`) and Resend sending; simple pay-statement generator from employer-supplied figures with draft PDF and approved email. Pay statements never calculate withholding, run payroll, file returns or move wages, and never mark wages paid or add an expense.

Deferred / out of MVP (do not build without asking):
- Recurring invoices, advanced accounting, bank statement import (stretch only), South African pack (stretch only), email reminders (stretch only), AI-generated tax explanations.
- Out entirely: payroll calculations, W-2/1099 generation, filing with the IRS or a state, bank feeds, multi-user/accountant access, sales tax calculation, multiple currencies, fiscal years.
- Not in MVP audience: fiscal-year filers, farmers/fishermen special rules, nonprofits, businesses over the payroll-deposit limit (see `docs/RULE_NOTES.md` §2 for the corrected wording).

**Ask Charon before changing the scope.**

### Feature switches (release configuration)

- `lib/features.ts` enables a feature only when its server env var is exactly lowercase `true`.
- `TKB_ENABLE_WHATSAPP` — Settings → WhatsApp, the Meta and Resend webhooks, invoice-email history. Off (`false`) for the recording/submission demo; WhatsApp is implemented but awaiting live end-to-end validation.
- `TKB_ENABLE_PAY_STATEMENTS` — `/pay-statements` pages, creation, navigation and PDF download. Independent of WhatsApp; enable in Production only after the hosted tables (`payroll_employees`, `pay_statements`, `pay_statement_lines` from migration `0008`) and the hosted save → PDF check are confirmed.
- `TKB_ENABLE_PAY_STATEMENT_EMAIL` — pay-statement email controls and their server actions. Default off: the pay-statement flow is PDF-only unless explicitly enabled. Invoice-email delivery stays under the WhatsApp flag.

### Hard rules

- **No Teddy K Group private data, ever.** No real company names, registration or tax numbers, client names, invoices, amounts, bank details, emails or documents in code, seed data, tests, screenshots or the video. All demo data is invented (the demo business is the fictional "Maple & Main Bakery LLC").
- **No secrets in the repo.** Secrets live in `.env.local` and Vercel env vars only. `.env*` is in `.gitignore` from the first commit (with `!.env.example`). Never invent a key or URL. Never commit, print or paste real values into docs, logs or chat.
- **Every migration that creates a table must include its grants** to `authenticated` and `service_role` — **never `anon`**. This Supabase project does not auto-grant table privileges; RLS policies alone are not enough (a missing grant fails with `42501 permission denied`). See `supabase/migrations/0003_grants.sql`.
- **Commit after every working step.** Small, descriptive commits on `main`.
- **The GitHub repo stays private** until Charon switches it to public just before submitting.
- Keep `NEXUS_LOG.md` updated after each session. Record only what was actually observed — mark unknown model routing, timings and spend as unknown.
- Codex reviews and writes tests on its own branch or after Claude's step is committed; the two never edit the same files at once.

### Product copy rules

- Say **"Cash surplus"**, never "profit".
- Every deadline carries: "Check with the IRS, the Texas Comptroller or your CPA." The app reminds; it does not give tax advice.
- Dates in the UI: **MM/DD/YYYY**. Money: **USD**. Audience is US small business owners.
- Tax set-aside is labelled an estimate, not tax advice.

### Compliance engine rules

- Each jurisdiction is a rules pack (`us-federal`, `us-tx`). Each pack has its own business-day rule and holiday calendar; never apply one pack's rule to another pack's dates. Owner-entered dates for other states are shown exactly as entered, even on a weekend.
- Every rule carries `key`, `title`, `appliesWhen(profile)`, `dueDates(year)`, `sourceUrl`, `lastChecked`, `explanation`, and `coverage: "complete" | "partial"`.
- Ask legal structure and federal tax treatment separately (an LLC can be taxed as an S corp).
- Payroll items are `coverage: "partial"` and the calendar must list the gaps (not just a disclaimer).
- Where `docs/RULE_NOTES.md` corrects the brief (e.g. Texas taxable-entity applicability), implement the corrected rule.

### WhatsApp, email and document rules (brief 4.6)

- A linked WhatsApp number belongs to exactly one active business. Messaging the business number is not authorisation: linking requires an expiring, single-use code created in Settings by the signed-in owner. Unknown senders get setup instructions and no business data.
- Meta webhooks verify `X-Hub-Signature-256` against `META_APP_SECRET` on the raw body before parsing and refuse requests when it is unset. Meta message ids (`wamid`) are stored in `whatsapp_messages.provider_message_id` with a unique constraint so retries never duplicate records or actions.
- WhatsApp text and receipt text are untrusted input. Application code (not the model) validates draft refs, ownership, amounts, categories and permitted actions.
- Receipt drafts (`R-###`) expire and stay business-scoped; temporary media is deleted when a draft expires or is cancelled. Nothing is saved as an expense until `SAVE R-###`.
- Email drafts (`I-###` for invoices, `P-###` for pay statements) record the PDF SHA-256, recipient, subject and body. `SEND` only works while the current PDF hash matches the approved draft; any change invalidates approval. One send per draft (unique idempotency key); uncertain provider responses are recorded as `uncertain` and never retried blindly. A provider-accepted email is `sent`, not `delivered`.
- Pay statements: net pay = gross earnings − employee deductions in integer cents; the owner must confirm the deduction list is complete; inconsistent totals are rejected.

### Onboarding rules (brief 4.1)

1. Business name, state of formation / where it does business.
2. Legal structure: sole proprietorship · LLC · corporation · general partnership · limited partnership.
3. Federal tax treatment: Schedule C · partnership (1065) · S corporation (1120-S) · C corporation (1120). Only show valid combinations for the chosen structure.
4. Personal estimated tax reminders: Yes / No / Not sure. Default Yes for Schedule C; ask partners and S corp shareholders; hide for C corps. "Not sure" shows reminders with a "confirm with your CPA" tag.
5. Employees none/yes; if yes: payroll provider?, 941 quarterly or 944 annual?, deposit schedule monthly or semiweekly?
6. Pays independent contractors (1099-NEC)?
7. Collects sales tax? Filing frequency?
8. Texas only: annualized total revenue above the $2.65M no-tax-due threshold (2026 and 2027 reports)?
