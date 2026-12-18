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

- **WhatsApp receipt capture** through the Twilio WhatsApp sandbox. An owner links a number in Settings with an expiring, single-use code, sends a receipt photo, reviews the extracted draft (`R-014`), corrects fields with `CORRECT R-014 <field> <value>` and confirms with `SAVE R-014` or `CANCEL R-014`.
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

Next.js App Router, TypeScript and Tailwind; Supabase Postgres, Auth and private receipt storage; Vercel hosting; Fireworks receipt extraction (`FIREWORKS_VISION_MODEL`, key `TKB_FIREWORKS_API_KEY`); server-side PDFs; Twilio WhatsApp sandbox (`twilio` Node SDK); Resend email (`resend` Node SDK); Vitest for automated checks.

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

Database migrations are in `supabase/migrations/` and are applied in order from the Supabase SQL Editor (`0001_init.sql` through `0009_meta_whatsapp.sql`).

### WhatsApp and email setup (brief 4.6)

Two WhatsApp providers are supported and selected with `WHATSAPP_PROVIDER` (`twilio` or `meta`). When it is unset, Twilio is used if the `TWILIO_*` settings are complete, otherwise Meta if the `META_*` settings are complete. Twilio and Meta share the same linking flow, drafts, approvals and business-ownership checks; only the webhook and the send/download client differ. Migration `0009_meta_whatsapp.sql` adds Meta message ids, reply status tracking and the status table, and must be applied before Meta is enabled.

1. **Twilio WhatsApp sandbox**: in the Twilio Console open Messaging → Try it out → Send a WhatsApp message and join the sandbox from your phone. Copy the Account SID, Auth Token and sandbox number into `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM` (e.g. `whatsapp:+14155238886`).
2. **Public webhook**: the webhook needs a public HTTPS URL. For local testing run an HTTPS tunnel, e.g. `ngrok http 3000`, and set the "When a message comes in" URL in the Twilio sandbox to `https://<your-tunnel>/api/webhooks/twilio/whatsapp` (HTTP POST). Put that exact URL in `TWILIO_WEBHOOK_URL` — signatures are validated against it, and the webhook refuses requests while it is unset.
3. **Linking**: in Settings → WhatsApp, enter your phone number in international format (`+1…`), get the six-digit code, then message `LINK <code>` from that WhatsApp number to the sandbox number within 10 minutes. Joining the sandbox alone does not link an account.
4. **Resend**: create an API key and verify a sending domain or address. Set `RESEND_API_KEY` and `RESEND_FROM_EMAIL` (e.g. `Teddy K Books <books@yourdomain>`). Add a Resend webhook for `email.delivered`, `email.bounced`, `email.failed` and `email.complained` pointing at `https://<your-app>/api/webhooks/resend` and put its signing secret (`whsec_…`) in `RESEND_WEBHOOK_SECRET`.
5. **Meta WhatsApp Cloud API (alternative provider)**: in the Meta app dashboard (developers.facebook.com) add the WhatsApp product to an app and link a WhatsApp Business Account and a test/business phone number. Copy the App Secret into `META_APP_SECRET`, a System User access token with `whatsapp_business_messaging` into `META_WHATSAPP_ACCESS_TOKEN`, and the phone number id (not the display number) into `META_WHATSAPP_PHONE_NUMBER_ID`. Generate a random verify token locally (e.g. 32 random bytes as hex) into `META_WEBHOOK_VERIFY_TOKEN` — never commit or paste it. Set `WHATSAPP_PROVIDER=meta`.
6. **Meta webhook subscription**: the webhook URL is `https://<your-app>/api/webhooks/meta/whatsapp` (for local testing use the ngrok HTTPS URL). In the Meta app dashboard open WhatsApp → Configuration → Webhook → Edit, enter the callback URL and the same verify token, and click Verify and save. Meta sends `GET …?hub.mode=subscribe&hub.verify_token=…&hub.challenge=…`; the route returns the challenge as plain text only when the token matches. Then subscribe to the **messages** webhook field. Every `POST` is verified against `X-Hub-Signature-256` (HMAC-SHA256 of the raw body with the App Secret) before parsing; requests are refused while the secret is unset. Meta's webhook is set at the app level, so it applies to both local tunnel and production URLs — use a separate Meta app or update the URL when switching. Replies are plain text and deliver inside Meta's 24-hour customer service window (the owner's message opens it).
7. Use fictional customers and a controlled test inbox for demos. Never put real keys in the repository.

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

Hidden features: leave `TKB_ENABLE_WHATSAPP` and `TKB_ENABLE_PAY_STATEMENTS` unset. When they are not `"true"`, the Settings → WhatsApp section, the Twilio, Meta and Resend webhooks, invoice email history and `/pay-statements` are hidden (404). Enabling them later also needs `TWILIO_*` (or `WHATSAPP_PROVIDER=meta` with the four `META_*` variables) and `RESEND_*` from `.env.example`, plus migrations `0006`–`0009`.

Meta WhatsApp Cloud API variables when that provider is chosen (server-only, Production):

| Variable | Value / notes |
| --- | --- |
| `TKB_ENABLE_WHATSAPP` | `true` (required — the Meta webhook is 404 while unset) |
| `WHATSAPP_PROVIDER` | `meta` |
| `META_WEBHOOK_VERIFY_TOKEN` | random string you generate; also entered in the Meta webhook settings |
| `META_APP_SECRET` | Meta app App Secret (verifies `X-Hub-Signature-256`) |
| `META_WHATSAPP_ACCESS_TOKEN` | WhatsApp Business System User access token |
| `META_WHATSAPP_PHONE_NUMBER_ID` | Cloud API phone number id |
| `META_GRAPH_API_VERSION` | optional; defaults to `v23.0` |

Meta webhook callback URL for production: `https://teddy-k-books.vercel.app/api/webhooks/meta/whatsapp` (subscribe to the `messages` field). The Twilio variables are not needed when `WHATSAPP_PROVIDER=meta`.

Supabase Auth → URL Configuration: Site URL `https://teddy-k-books.vercel.app`; Redirect URLs must include `https://teddy-k-books.vercel.app/auth/callback`.

Migrations required for production: `0001`–`0005` (already applied). `0006`–`0009` are only needed before enabling the hidden features (`0009` adds Meta message ids and delivery status tracking).

Receipt uploads: Vercel caps function request/response bodies at 4.5 MB. The web uploader resizes photos in the browser (max 1800 px, JPEG) to 2.5 MB or less, so originals up to 10 MB work; the server action also rejects anything over 2.5 MB.

## Data and compliance

Demo businesses, customers, invoices, receipts and bank details are fictional. Private business records and Nexus verification screenshots stay outside the repository.

Calendar rules use checked official sources; a language model does not calculate filing deadlines. The product tracks tasks and cash activity and does not file returns or calculate tax liability. The tax set-aside is an owner-selected estimate.

## How this is being built

The concept comes from my own internal bookkeeping workflow. No application code from an existing tool has been reused in this repository.

The planning brief was drafted with Claude chat. Repository documentation and configuration were prepared with ChatGPT using the GitHub integration. Application development with Claude Code and Codex through Nexus is planned; verified sessions will be recorded in `NEXUS_LOG.md`. This repository setup is not claimed as Nexus usage.

## Licence

[MIT](LICENSE).
