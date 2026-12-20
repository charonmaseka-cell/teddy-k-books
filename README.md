# Teddy K Books

Books, receipts and compliance reminders for owner-run US small businesses.

Teddy K Books brings invoices, confirmed expenses and upcoming filing tasks into one place. The first release targets calendar-year businesses, with US federal reminders and a Texas rules pack.

**Developer:** Charon Maseka  
**Build:** Fireworks Ultra-Fast Buildathon · Startup track · Nexus Auto (open + closed models)

## Project status

Under active development during build week (15–20 December 2026). Built so far: business onboarding, the federal + Texas compliance calendar, customers, invoices with PDF download and payments, receipt capture with Fireworks extraction (web and WhatsApp), WhatsApp invoice email approval with Resend delivery, a simple pay-statement generator, cash overview, expense editing, and private receipt storage. Migrations `0006`–`0008` and the Twilio/Resend configuration still need to be applied/verified live. Vercel deployment is pending. Day-by-day notes are in [NEXUS_LOG.md](NEXUS_LOG.md).

## Planned release

- Business onboarding with separate legal structure and federal tax treatment.
- A personalised deadline calendar with official sources, review dates, coverage notes and date overrides.
- Customers, invoices, PDF downloads and payment recording.
- Receipt extraction using a Fireworks-hosted vision model, with editable fields and confirmation before an expense is saved.
- File and transaction duplicate warnings.
- Cash in, cash out, cash surplus, an owner-selected tax set-aside estimate and upcoming tasks.

Added 18 December 2026 (brief 4.6):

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

## Planned stack

Next.js App Router, TypeScript and Tailwind; Supabase Postgres, Auth and private receipt storage; Vercel hosting; Fireworks receipt extraction (`FIREWORKS_VISION_MODEL`, key `TKB_FIREWORKS_API_KEY`); server-side PDFs; Meta WhatsApp Cloud API (Graph API over HTTPS); Resend email (`resend` Node SDK); Vitest for automated checks.

## Development

Clone the repository:

```sh
git clone https://github.com/charonmaseka-cell/teddy-k-books.git
cd teddy-k-books
```

Application coding runs through Fireworks Nexus with Nexus Auto. The entry points are `nexus claude` and `nexus codex`, subject to a verified local Nexus setup.

```sh
npm install        # install dependencies
npm run dev        # start the app at http://localhost:3000
npm test           # run the Vitest unit tests
npm run build      # production build
```

Database migrations are in `supabase/migrations/` and are applied in order from the Supabase SQL Editor (`0001_init.sql` through `0011_repair_provider_message_id.sql`).

### WhatsApp and email setup (brief 4.6)

WhatsApp uses the Meta WhatsApp Cloud API only (webhook at `/api/webhooks/meta/whatsapp`). Migration `0009_meta_whatsapp.sql` adds Meta message ids, reply status tracking and the status table; `0010_meta_only_whatsapp.sql` replaces the old Twilio message-id column with one provider-neutral deduplication id while keeping existing rows; `0011_repair_provider_message_id.sql` is the rerunnable repair for databases where 0010 already ran or stopped part-way (it reads legacy columns only when they exist). All of them must be applied before WhatsApp is enabled.

1. **Meta app**: in the Meta app dashboard (developers.facebook.com) add the WhatsApp product to an app and link a WhatsApp Business Account and a test/business phone number. Copy the App Secret into `META_APP_SECRET`, a System User access token with `whatsapp_business_messaging` into `META_WHATSAPP_ACCESS_TOKEN`, and the phone number id (not the display number) into `META_WHATSAPP_PHONE_NUMBER_ID`.
2. **Verify token**: generate a random verify token locally (e.g. 32 random bytes as hex) into `META_WEBHOOK_VERIFY_TOKEN` — never commit or paste it. The GET handshake at `/api/webhooks/meta/whatsapp` returns `hub.challenge` as plain text only when `hub.mode=subscribe` and `hub.verify_token` matches it.
3. **Webhook subscription**: the callback URL is `https://<your-app>/api/webhooks/meta/whatsapp` (for local testing use an HTTPS tunnel such as `ngrok http 3000`). In the Meta app dashboard open WhatsApp → Configuration → Webhook → Edit, enter the callback URL and the same verify token, and click Verify and save. Then subscribe to the **messages** webhook field. Every `POST` is verified against `X-Hub-Signature-256` (HMAC-SHA256 of the raw body with the App Secret) before parsing; requests are refused while the secret is unset. Meta's webhook is set at the app level, so it applies to both local tunnel and production URLs — use a separate Meta app or update the URL when switching.
4. **Linking**: in Settings → WhatsApp, enter your phone number in international format (`+1…`), get the six-digit code, then message `LINK <code>` from that WhatsApp number to the Teddy K Books WhatsApp number within 10 minutes. Messaging the business number alone does not link an account. Replies are plain text and deliver inside Meta's 24-hour customer service window (the owner's message opens it).
5. **Resend**: create an API key and verify a sending domain or address. Set `RESEND_API_KEY` and `RESEND_FROM_EMAIL` (e.g. `Teddy K Books <books@yourdomain>`). Add a Resend webhook for `email.delivered`, `email.bounced`, `email.failed` and `email.complained` pointing at `https://<your-app>/api/webhooks/resend` and put its signing secret (`whsec_…`) in `RESEND_WEBHOOK_SECRET`.
6. Use fictional customers and a controlled test inbox for demos. Never put real keys in the repository.

`.env.example` contains placeholders only. Local credentials belong in the ignored `.env.local` file. Production credentials will be configured in Vercel after provisioning. Server credentials and receipt extraction stay on the server.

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

Hidden features: leave `TKB_ENABLE_WHATSAPP` and `TKB_ENABLE_PAY_STATEMENTS` unset. When they are not `"true"`, the Settings → WhatsApp section, the Meta and Resend webhooks, invoice email history and `/pay-statements` are hidden (404). Enabling them later also needs the four `META_*` variables and `RESEND_*` from `.env.example`, plus migrations `0006`–`0011`.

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

Migrations required for production: `0001`–`0005` (already applied). `0006`–`0011` are only needed before enabling the hidden features (`0009` adds Meta message ids and delivery status tracking; `0010` replaces the Twilio message-id column with the single `provider_message_id` dedup column, keeping existing rows; `0011` is the safe repair if `0010` was already run or failed part-way).

Receipt uploads: Vercel caps function request/response bodies at 4.5 MB. The web uploader resizes photos in the browser (max 1800 px, JPEG) to 2.5 MB or less, so originals up to 10 MB work; the server action also rejects anything over 2.5 MB.

## Data and compliance

Demo businesses, customers, invoices, receipts and bank details are fictional. Private business records and Nexus verification screenshots stay outside the repository.

Calendar rules use checked official sources; a language model does not calculate filing deadlines. The product tracks tasks and cash activity and does not file returns or calculate tax liability. The tax set-aside is an owner-selected estimate.

## How this is being built

The concept comes from my own internal bookkeeping workflow. No application code from an existing tool has been reused in this repository.

The planning brief was drafted with Claude chat. Repository documentation and configuration were prepared with ChatGPT using the GitHub integration. Application development with Claude Code and Codex through Nexus is planned; verified sessions will be recorded in `NEXUS_LOG.md`. This repository setup is not claimed as Nexus usage.

## Licence

[MIT](LICENSE).
