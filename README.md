# Teddy K Books

Books, receipts and compliance reminders for owner-run US small businesses.

Teddy K Books brings invoices, confirmed expenses and upcoming filing tasks into one place. The first release targets calendar-year businesses, with US federal reminders and a Texas rules pack.

**Developer:** Charon Maseka  
**Build:** Fireworks Ultra-Fast Buildathon · Startup track · Nexus Auto (open + closed models)

## Project status

Built during 15–20 December 2026 and deployed at **[teddy-k-books.vercel.app](https://teddy-k-books.vercel.app)**.

The application includes onboarding, a federal + Texas deadline calendar, customers, invoices with PDF downloads and payment recording, Fireworks receipt extraction with owner confirmation, duplicate warnings, expense editing, private receipt storage and a cash overview. Meta WhatsApp workflows and employer-supplied pay statements are implemented extensions, excluded from the live hackathon demo because their end-to-end production flows are not validated.

**Final demo scope:** the web application. No new WhatsApp business number or account is required for the submission. Keep WhatsApp and pay-statement controls disabled in the public deployment; retain their implementation as the next integration pathway. The final review and recording sequence are in [docs/FINAL_REVIEW.md](docs/FINAL_REVIEW.md).

### Verification status — 20 December 2026

| Area | Observed evidence | Remaining verification |
| --- | --- | --- |
| Hosted application and sign-in | Deployed application shown in the browser; Resend marked a Books sign-in email delivered; the owner reached Settings. | Repeat the complete judge-facing demo on the submitted deployment. |
| Web receipt capture | Extraction, owner confirmation, dashboard update and duplicate warnings demonstrated in local-development screenshots. | Repeat this flow on the hosted deployment before describing it as production-verified. |
| Meta WhatsApp | Meta dashboard showed the callback verified. Settings was visible and generated an expiring link code. | Successful inbound account linking, a receipt saved by WhatsApp, and an approved invoice email have not yet been demonstrated end to end. |
| Pay statements | Generator, PDF and approval logic implemented; automated checks reported in the build log. | Hosted enablement and a live approved-email run have not been confirmed. |
| Database repair | The owner reported running the new `0011` repair successfully in Supabase after the old `0010` rerun failed. | No independent hosted-schema inspection was completed in this documentation review. |

A configured webhook or visible feature is not evidence that the whole workflow has passed. The demo should show confirmed runs and label any unverified integration explicitly. Historical implementation and test results are recorded in [NEXUS_LOG.md](NEXUS_LOG.md).

## Implemented workflows

- Business onboarding with separate legal structure and federal tax treatment.
- A personalised deadline calendar with official sources, review dates, coverage notes and date overrides.
- Customers, invoices, PDF downloads and payment recording.
- Receipt extraction using a Fireworks-hosted vision model, with editable fields and confirmation before an expense is saved.
- File and transaction duplicate warnings.
- Cash in, cash out, cash surplus, a tax set-aside estimate (currently a fixed 25% in the dashboard) and upcoming tasks.

### Implemented extensions — excluded from the live demo

Added 18 December 2026 (brief 4.6). The following describes the implemented design; it is not a claim of a successful live Meta or document-email run:

- **WhatsApp receipt capture** through the Meta WhatsApp Cloud API. An owner links a number in Settings with an expiring, single-use code, sends a receipt photo, reviews the extracted draft (`R-014`), corrects fields with `CORRECT R-014 <field> <value>` and confirms with `SAVE R-014` or `CANCEL R-014`.
- **Invoice email approval**: "Email invoice INV-0001 to Riverbend Cafe." prepares the PDF, recipient, subject and body as draft `I-014`; `SEND I-014` sends it once through Resend; `CANCEL I-014` discards it. Sending history appears on the invoice page.
- **Pay statements**: a simple generator for employer-supplied figures (draft PDF, explicit deduction-completeness confirmation, document-specific email approval). It does not calculate withholding, run payroll, file returns or move wages.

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

**Final demo configuration:** set `TKB_ENABLE_WHATSAPP=false` and `TKB_ENABLE_PAY_STATEMENTS=false` in Vercel Production, then redeploy. This hides unfinished setup routes and document-email controls while leaving Supabase SMTP sign-in and the core web workflow available. Applying these production values must be confirmed separately; this documentation commit does not change Vercel settings.

Feature flags control availability; they are not a record of live test results. `TKB_ENABLE_WHATSAPP=true` enables WhatsApp Settings, the Meta/Resend webhooks and invoice-email history. `TKB_ENABLE_PAY_STATEMENTS=true` enables the pay-statement pages and PDF routes. Leave an unverified workflow hidden from the public demo until it can be completed reliably. The 20 December screenshot shows WhatsApp Settings enabled; pay-statement production status has not been confirmed. Configure the corresponding `META_*` and `RESEND_*` variables and apply the required migrations before testing.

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

The latest logged application suite reports **226/226 tests passed**; the migration repair session separately reports **143/143 checks** against reconstructed in-memory database states. Those are historical session reports, not a new test run or proof of hosted integration success. See [NEXUS_LOG.md](NEXUS_LOG.md) for scope and limitations.

Private submission evidence must come from my registered Nexus account: Analytics → Usage for build-week dates, total tokens and model names, plus Savings for the last seven days. Keep the Nexus Account ID visible and redact API keys, email addresses and billing details. A screenshot of a model status bar or account-wide token totals alone does not establish which project task ran in a particular session.

## Submission access and demo

The repository must be public for submission. A credential-pattern review covered all 45 commits reachable from the only listed ref, `refs/heads/main`, through `d4f3cd7`, and all 295 unique text-file versions. No credential matches requiring action were found; apparent assignment matches were empty `.env.example` fields. Six binary assets, unreachable history and local/untracked files were outside this scan. This was a pattern-based review, not a Gitleaks run or a guarantee that every possible secret format was detected. See [the final review](docs/FINAL_REVIEW.md) for scope.

The demo uses fictional data and shows a real input through the deployed application. WhatsApp and pay-statement integrations are described as implemented but live-unverified until their complete runs are demonstrated. The video includes my own human narration.

Official submission deadline: **21 December 2026, 04:59 UTC / 06:59 SAST**. See the [official rules](https://ultra-fast-buildathon.fireworks.ai/rules).

## Licence

[MIT](LICENSE).
