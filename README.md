# Teddy K Books

Books, receipts and compliance reminders for owner-run US small businesses.

Teddy K Books brings invoices, confirmed expenses and upcoming filing tasks into one place. The first release targets calendar-year businesses, with US federal reminders and a Texas rules pack.

**Developer:** Charon Maseka  
**Build:** Fireworks Ultra-Fast Buildathon · Startup track · Nexus Auto (open + closed models)

## Project status

Built during 15–20 December 2026 and deployed at **[teddy-k-books.vercel.app](https://teddy-k-books.vercel.app)**.

The application includes onboarding, a federal + Texas deadline calendar, customers, invoices with PDF downloads and payment recording, Fireworks receipt extraction with owner confirmation, duplicate warnings, expense editing, private receipt storage and a cash overview. The web pay-statement generator (draft PDF download only) is a demo candidate, confirmed only after its hosted save → PDF check passes. Meta WhatsApp and document-email delivery are implemented but awaiting live end-to-end validation and are outside the live hackathon demo.

**Final demo scope:** the core web application, plus web pay statements if the hosted save → PDF check passes before recording. WhatsApp is disabled for this demo (`TKB_ENABLE_WHATSAPP=false`); stop WhatsApp account, number, QR and onboarding work. Pay-statement email controls are disabled (`TKB_ENABLE_PAY_STATEMENT_EMAIL=false`), so the pay-statement flow is PDF-only. No new WhatsApp business number or account is required. The final review and recording sequence are in [docs/FINAL_REVIEW.md](docs/FINAL_REVIEW.md).

### Verification status — 20 December 2026

| Area | Observed evidence | Remaining verification |
| --- | --- | --- |
| Hosted application and sign-in | Deployed application shown in the browser; Resend marked a Books sign-in email delivered; the owner reached Settings. | Repeat the complete judge-facing demo on the submitted deployment. |
| Web receipt capture | Extraction, owner confirmation, dashboard update and duplicate warnings demonstrated in local-development screenshots. | Repeat this flow on the hosted deployment before describing it as production-verified. |
| Meta WhatsApp | Meta dashboard showed the callback verified. Settings was visible and generated an expiring link code. | Successful inbound account linking, a receipt saved by WhatsApp, and an approved invoice email have not yet been demonstrated end to end. |
| Pay statements (web, PDF-only) | Pages, creation action and PDF route are independent of WhatsApp; email controls/actions are hidden and guarded by `TKB_ENABLE_PAY_STATEMENT_EMAIL` (default off). Arithmetic (2,000.00 − 300.00 = 1,700.00), PDF render, flag independence and disabled email actions are covered by local tests. On 21 December the flag reads in the `/pay-statements/new` page and the signed-in sidebar were moved after `await connection()`, so a build made with the flag off can no longer bake a static 404 or a sidebar without “Pay statements”; a build with all flags off, then run with `TKB_ENABLE_PAY_STATEMENTS=true`, now streams the sign-in redirect for `/pay-statements`, `/pay-statements/new` and `/pay-statements/[id]` and includes the nav item. A read-only anon probe of the hosted Supabase project returned `42501 permission denied` for `payroll_employees`, `pay_statements` and `pay_statement_lines`, which means the three tables from migration `0008` exist and carry no `anon` grant. | The authenticated production save → PDF rehearsal has not been run (no Vercel or browser access in this session, and no sign-in session). The hosted RLS policies and `authenticated`/`service_role` grants were not directly inspected. After `70eff82` auto-deployed to production, anonymous probes showed the new code is live but `/pay-statements`, `/pay-statements/new`, `/pay-statements/[id]` and the PDF route all return the disabled/not-found state — `TKB_ENABLE_PAY_STATEMENTS` is not `"true"` in the Vercel Production runtime. Set the three flags in Vercel Production and redeploy. |
| Database repair | The owner reported running the new `0011` repair successfully in Supabase after the old `0010` rerun failed. | No independent hosted-schema inspection was completed in this documentation review. |

A configured webhook or visible feature is not evidence that the whole workflow has passed. The demo should show confirmed runs and label any unverified integration explicitly. Historical implementation and test results are recorded in [NEXUS_LOG.md](NEXUS_LOG.md).

## Implemented workflows

- Business onboarding with separate legal structure and federal tax treatment.
- A personalised deadline calendar with official sources, review dates, coverage notes and date overrides.
- Customers, invoices, PDF downloads and payment recording.
- Receipt extraction using a Fireworks-hosted vision model, with editable fields and confirmation before an expense is saved.
- File and transaction duplicate warnings.
- Cash in, cash out, cash surplus, a tax set-aside estimate (currently a fixed 25% in the dashboard) and upcoming tasks.

### Implemented extensions (brief 4.6)

Added 18 December 2026. The following describes the implemented design; it is not a claim of a successful live Meta or document-email run:

- **Pay statements (web, PDF-only demo candidate)**: Pay statements → New statement → fictional employee and employer-supplied figures → confirm the deduction list is complete → save draft → view statement → Download PDF. Shows gross earnings, supplied deductions and net pay; the draft PDF is labelled DRAFT and carries the employer-supplied-figures disclaimer. The app formats supplied figures and calculates net pay (gross earnings − employee deductions); it does not calculate tax withholding, process payroll, file returns or transfer wages. The flow is independent of WhatsApp. Email preparation/sending exists in code but is hidden and its server actions are guarded by `TKB_ENABLE_PAY_STATEMENT_EMAIL` (default off).
- **WhatsApp receipt capture (implemented, awaiting live end-to-end validation; disabled for this demo)**: through the Meta WhatsApp Cloud API. An owner links a number in Settings with an expiring, single-use code, sends a receipt photo, reviews the extracted draft (`R-014`), corrects fields with `CORRECT R-014 <field> <value>` and confirms with `SAVE R-014` or `CANCEL R-014`.
- **Document email approval (outside the live demo)**: "Email invoice INV-0001 to Riverbend Cafe." prepares the PDF, recipient, subject and body as draft `I-014`; `SEND I-014` sends it once through Resend; `CANCEL I-014` discards it. Pay-statement email drafts (`P-###`) use the same hash-bound approval. Sending history appears on the invoice page when WhatsApp is enabled.

Texas is the initial state pack. Other state dates are entered by the owner. Payroll reminders provide partial coverage with the missing obligations listed explicitly. Filing, payroll calculations, bank feeds and advanced accounting are outside the initial release.

## Repository guide

| File | Purpose |
| --- | --- |
| [Build brief](docs/BUILD_BRIEF.md) | Product scope, data model, schedule, demo and acceptance criteria |
| [Rule notes](docs/RULE_NOTES.md) | Source checks and corrections to apply before implementing tax rules |
| [Engineering conventions](AGENTS.md) | Build workflow and implementation standards |
| [Claude Code context](CLAUDE.md) | Entry point for Claude Code |
| [Nexus log](NEXUS_LOG.md) | Actual build sessions and supporting evidence |
| [Environment template](.env.example) | Configuration names with empty values |

## Stack

Next.js App Router, TypeScript and Tailwind; Supabase Postgres, Auth and private receipt storage; Vercel hosting; Fireworks receipt extraction (`FIREWORKS_VISION_MODEL`, key `TKB_FIREWORKS_API_KEY`); server-side PDFs; Meta WhatsApp Cloud API (Graph API over HTTPS); Resend email (`resend` Node SDK); Vitest for automated checks.

## Development

Clone the repository:

```sh
git clone https://github.com/charonmaseka-cell/teddy-k-books.git
cd teddy-k-books
```

For new application work, verify the Fireworks Nexus connection before coding. The entry points are `nexus claude` and `nexus codex`, subject to the installed CLI setup. Historical sessions with unverified routing remain identified as such in `NEXUS_LOG.md`.

```sh
npm install        # install dependencies
npm run dev        # start the app at http://localhost:3000
npm test           # run the Vitest unit tests
npm run build      # production build
```

Database migrations are in `supabase/migrations/` and are applied in order from the Supabase SQL Editor (`0001_init.sql` through `0011_repair_provider_message_id.sql`).

### Optional integration setup (brief 4.6)

Deferred until after the hackathon demo. Keep the application implementation in place; do not create or migrate a WhatsApp business account just to record the video. Supabase SMTP for web sign-in remains enabled.

WhatsApp uses the Meta WhatsApp Cloud API only (webhook at `/api/webhooks/meta/whatsapp`). Migration `0009_meta_whatsapp.sql` adds Meta message ids, reply status tracking and the status table; `0010_meta_only_whatsapp.sql` replaces the old Twilio message-id column with one provider-neutral deduplication id while keeping existing rows; `0011_repair_provider_message_id.sql` is the rerunnable repair for databases where 0010 already ran or stopped part-way (it reads legacy columns only when they exist). All of them must be applied before WhatsApp is enabled.

1. **Meta app**: in the Meta app dashboard (developers.facebook.com) add the WhatsApp product to an app and link a WhatsApp Business Account and a test/business phone number. Copy the App Secret into `META_APP_SECRET`, a System User access token with `whatsapp_business_messaging` into `META_WHATSAPP_ACCESS_TOKEN`, and the phone number id (not the display number) into `META_WHATSAPP_PHONE_NUMBER_ID`.
2. **Verify token**: generate a random verify token locally (e.g. 32 random bytes as hex) into `META_WEBHOOK_VERIFY_TOKEN` — never commit or paste it. The GET handshake at `/api/webhooks/meta/whatsapp` returns `hub.challenge` as plain text only when `hub.mode=subscribe` and `hub.verify_token` matches it.
3. **Webhook subscription**: the callback URL is `https://<your-app>/api/webhooks/meta/whatsapp` (for local testing use an HTTPS tunnel such as `ngrok http 3000`). In the Meta app dashboard open WhatsApp → Configuration → Webhook → Edit, enter the callback URL and the same verify token, and click Verify and save. Then subscribe to the **messages** webhook field. Every `POST` is verified against `X-Hub-Signature-256` (HMAC-SHA256 of the raw body with the App Secret) before parsing; requests are refused while the secret is unset. Meta's webhook is set at the app level, so it applies to both local tunnel and production URLs — use a separate Meta app or update the URL when switching.
4. **Linking**: in Settings → WhatsApp, enter your phone number in international format (`+1…`), get the six-digit code, then message `LINK <code>` from that WhatsApp number to the Teddy K Books WhatsApp number within 10 minutes. Messaging the business number alone does not link an account. Replies are plain text and deliver inside Meta's 24-hour customer service window (the owner's message opens it).
5. **Document email through Resend**: use a project-specific sending API key restricted to an existing verified domain. Set `RESEND_API_KEY` and `RESEND_FROM_EMAIL`. Add a Resend webhook for `email.delivered`, `email.bounced`, `email.failed` and `email.complained` pointing at `https://<your-app>/api/webhooks/resend` and put its signing secret (`whsec_…`) in `RESEND_WEBHOOK_SECRET`. A provider-accepted email is sent; delivery is a separate event.
6. **Sign-in email is separate**: configure custom SMTP in the Teddy K Books Supabase project's Authentication → Email → SMTP Settings. Resend uses host `smtp.resend.com`, port `465`, username `resend`, and the project-specific API key as password. Use a sender on the verified domain. Vercel's `RESEND_API_KEY` alone does not configure Supabase Auth email.
7. Use fictional customers and a controlled test inbox for demos. Keep this setup limited to Teddy K Books; do not change Akanya's credentials, DNS, infrastructure or project settings. Never put real keys in the repository.

`.env.example` contains placeholders only. Local credentials belong in the ignored `.env.local` file. Production credentials are configured in the Teddy K Books Vercel project. Server credentials and receipt extraction stay on the server.

## Deployment (Vercel)

Production URL: https://teddy-k-books.vercel.app

Required Vercel environment variables (Project → Settings → Environment Variables, Production):

| Variable | Value / notes |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | `https://teddy-k-books.vercel.app` |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable (anon) key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server-only; used by webhooks) |
| `TKB_FIREWORKS_API_KEY` | Fireworks service account key for receipt extraction (not the Nexus pass key) |
| `FIREWORKS_VISION_MODEL` | `accounts/fireworks/models/glm-5p3-flash` |

**Final demo configuration** (Vercel Production, then redeploy; values must be exactly lowercase):

```text
TKB_ENABLE_WHATSAPP=false
TKB_ENABLE_PAY_STATEMENTS=true
TKB_ENABLE_PAY_STATEMENT_EMAIL=false
```

- `TKB_ENABLE_WHATSAPP=false` hides WhatsApp Settings, the Meta and Resend webhooks and invoice-email history (404). The integration code and migrations are retained; WhatsApp is described as implemented but awaiting live end-to-end validation.
- `TKB_ENABLE_PAY_STATEMENT_EMAIL=false` (or unset) hides pay-statement email controls and blocks the email server actions; the pay-statement flow is PDF-only. Set it to `true` only when document email is being validated.
- **Do not enable `TKB_ENABLE_PAY_STATEMENTS=true` in Production until the hosted database check and save → PDF rehearsal pass** (see below). Timebox: if the hosted save → PDF path is not verified by 01:00 SAST, set `TKB_ENABLE_PAY_STATEMENTS=false`, leave pay statements out of the demo, and keep the core web demo. Pay-statement pages, actions, navigation and PDF download do not depend on WhatsApp.

**Database check before enabling pay statements:** migration `0008_pay_statements.sql` creates the three tables the pages need — `payroll_employees`, `pay_statements`, `pay_statement_lines` — with RLS policies and grants to `authenticated`/`service_role`. It depends on `businesses` (migration `0001`) and the `public.set_updated_at()` function (migration `0002`); grants follow the same rule as `0003`. In the Supabase Table Editor, look for `payroll_employees`, `pay_statements` and `pay_statement_lines`; in the SQL Editor, `select table_name from information_schema.tables where table_schema = 'public' and table_name in ('payroll_employees','pay_statements','pay_statement_lines');` should return three rows. The PDF-only flow does not query the email tables (`0007`). A read-only anon probe on 21 December returned `401` / `42501 permission denied` for all three tables, which shows they exist and that `anon` has no grant; a service-role probe was blocked by the session's auto-mode permission classifier, so hosted RLS policy and `authenticated`/`service_role` grant state was not directly inspected.

**Build-time vs runtime flags:** with `cacheComponents` enabled, any server component that reads a flag synchronously outside `connection()` is prerendered with the value present at build time. The `/pay-statements/new` page and the signed-in sidebar layout now await `connection()` before reading `TKB_ENABLE_PAY_STATEMENTS` / `TKB_ENABLE_PAY_STATEMENT_EMAIL`, so set the flags in Vercel Production (tick both Build and Runtime) and redeploy anyway — the build-time value is still used for any other prerendered output.

Feature flags control availability; they are not a record of live test results. Supabase SMTP sign-in is separate and stays enabled. After judging, disable the flags above (or remove them) and redeploy; see [docs/FINAL_REVIEW.md](docs/FINAL_REVIEW.md) for the Books-only configuration and cleanup.

Meta WhatsApp Cloud API variables (server-only, Production):

| Variable | Value / notes |
| --- | --- |
| `TKB_ENABLE_WHATSAPP` | `true` (required — the Meta webhook is 404 while unset) |
| `META_WEBHOOK_VERIFY_TOKEN` | random string you generate; also entered in the Meta webhook settings |
| `META_APP_SECRET` | Meta app App Secret (verifies `X-Hub-Signature-256`) |
| `META_WHATSAPP_ACCESS_TOKEN` | WhatsApp Business System User access token |
| `META_WHATSAPP_PHONE_NUMBER_ID` | Cloud API phone number id |
| `META_GRAPH_API_VERSION` | optional; defaults to `v23.0` |

Meta webhook callback URL for production: `https://teddy-k-books.vercel.app/api/webhooks/meta/whatsapp` (subscribe to the `messages` field). Remove any old `TWILIO_*` and `WHATSAPP_PROVIDER` variables from Vercel.

Supabase Auth → URL Configuration: Site URL `https://teddy-k-books.vercel.app`; Redirect URLs must include `https://teddy-k-books.vercel.app/auth/callback`.

For a new database, apply migrations `0001`–`0011` in order. For an existing database where the original `0010` already removed the legacy columns, use the `0011` forward repair rather than rerunning older migration bodies. `0011` checks which legacy columns exist, preserves existing deduplication ids, and stops on unresolved null or duplicate ids rather than inventing values.

Receipt uploads: Vercel caps function request/response bodies at 4.5 MB. The web uploader resizes photos in the browser (max 1800 px, JPEG) to 2.5 MB or less, so originals up to 10 MB work; the server action also rejects anything over 2.5 MB.

## Data and compliance

Demo businesses, customers, invoices, receipts and bank details are fictional. Private business records and Nexus verification screenshots stay outside the repository.

Calendar rules use checked official sources; a language model does not calculate filing deadlines. The product tracks tasks and cash activity and does not file returns or calculate tax liability. The tax set-aside is an estimate; the current dashboard uses 25%, and profile/rate editing is not implemented.

## How this is being built

The concept comes from my own internal bookkeeping workflow. No application code from an existing tool has been reused in this repository.

I developed the application with material AI assistance from Claude Code. Claude chat helped draft the brief; ChatGPT/Codex helped with documentation, configuration, review and troubleshooting through the GitHub integration.

The build log records confirmed `nexus claude` sessions on 15–16 December for the application foundation, authentication, onboarding, compliance engine and interface. Recorded routing included DeepSeek V4.1 Flash and Kimi K3.1 Pro. Later entries covering receipt storage, WhatsApp, email, pay statements and migration repairs have unverified or unknown Nexus routing; I do not count those entries as verified Nexus usage. Runtime Fireworks receipt extraction is separate from Nexus coding usage.

**Dashboard-confirmed Nexus usage:** the Nexus dashboard (Analytics → Usage, account `charonmaseka-711n39h`, last 14 days, reviewed 20 December 2026) shows usage on **15, 16, 17, 18 and 20 December 2026 — 88.78M tokens total** — with models `deepseek-v4p1-flash-1214`, `deepseek-v4p1-flash-1017`, `kimi-k3p1-pro`, `glm-5p3-flash` and `gpt-6-luna` (closed). This is account-level usage for those dates; the dashboard view did not attribute models or tokens to individual sessions, so per-session routing for the later entries remains unobserved and those entries are not reclassified.

The latest logged application suite reports **237/237 tests passed** (release-readiness pass, 20 December: adds feature-flag independence, disabled pay-statement email action guards and the 2,000.00 − 300.00 = 1,700.00 demo arithmetic); the migration repair session separately reports **143/143 checks** against reconstructed in-memory database states. Those are local/reconstructed checks, not proof of hosted integration success. See [NEXUS_LOG.md](NEXUS_LOG.md) for scope and limitations.

Private submission evidence must come from my registered Nexus account: Analytics → Usage for build-week dates, total tokens and model names, plus Savings for the last seven days. Keep the Nexus Account ID visible and redact API keys, email addresses and billing details. A screenshot of a model status bar or account-wide token totals alone does not establish which project task ran in a particular session.

## Submission access and demo

The repository must be public for submission. The final credential-pattern review scanned all reachable refs and commits plus tracked working-tree files; see [the final review](docs/FINAL_REVIEW.md) for exact scope and counts. No credential matches were found; six binary assets, unreachable history and local/untracked files were outside the scan. This was a pattern-based review, not a Gitleaks run or a guarantee that every possible secret format was detected.

The demo uses fictional data and shows a real input through the deployed application. Web pay statements are a demo candidate, confirmed only after the hosted save → PDF check passes. WhatsApp and document-email delivery are described as implemented but live-unverified and remain outside the live demonstration. The video includes my own human narration.

Official submission deadline: **21 December 2026, 04:59 UTC / 06:59 SAST**. See the [official rules](https://ultra-fast-buildathon.fireworks.ai/rules).

## Licence

[MIT](LICENSE).
