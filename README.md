# Teddy K Books

Books, receipts and compliance reminders for owner-run US small businesses.

Teddy K Books brings invoices, confirmed expenses and upcoming filing tasks into one place. The first release targets calendar-year businesses, with US federal reminders and a Texas rules pack.

**Developer:** Charon Maseka  
**Build:** Fireworks Ultra-Fast Buildathon · Startup track · Nexus Auto (open + closed models)

## Project status

Under active development during build week (15–20 December 2026). So far: Next.js + TypeScript + Tailwind scaffold, Supabase schema with row-level security, email magic-link sign-in, and business profile onboarding (legal structure and federal tax treatment asked separately). Supabase is provisioned; Vercel deployment, the deadline calendar, invoices, receipts and the cash overview are still to come. Day-by-day notes are in [NEXUS_LOG.md](NEXUS_LOG.md).

## Planned release

- Business onboarding with separate legal structure and federal tax treatment.
- A personalised deadline calendar with official sources, review dates, coverage notes and date overrides.
- Customers, invoices, PDF downloads and payment recording.
- Receipt extraction using a Fireworks-hosted vision model, with editable fields and confirmation before an expense is saved.
- File and transaction duplicate warnings.
- Cash in, cash out, cash surplus, an owner-selected tax set-aside estimate and upcoming tasks.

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

Next.js App Router, TypeScript and Tailwind; Supabase Postgres, Auth and private receipt storage; Vercel hosting; Fireworks receipt extraction; server-side invoice PDFs; Vitest for automated checks. Package versions and the vision model will be selected and verified during implementation.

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

Database migrations are in `supabase/migrations/` and are applied in order from the Supabase SQL Editor (`0001_init.sql`, then `0002_constraints_and_invoice_details.sql`).

`.env.example` contains placeholders only. Local credentials belong in the ignored `.env.local` file. Production credentials will be configured in Vercel after provisioning. Server credentials and receipt extraction stay on the server.

## Data and compliance

Demo businesses, customers, invoices, receipts and bank details are fictional. Private business records and Nexus verification screenshots stay outside the repository.

Calendar rules use checked official sources; a language model does not calculate filing deadlines. The product tracks tasks and cash activity and does not file returns or calculate tax liability. The tax set-aside is an owner-selected estimate.

## How this is being built

The concept comes from my own internal bookkeeping workflow. No application code from an existing tool has been reused in this repository.

The planning brief was drafted with Claude chat. Repository documentation and configuration were prepared with ChatGPT using the GitHub integration. Application development with Claude Code and Codex through Nexus is planned; verified sessions will be recorded in `NEXUS_LOG.md`. This repository setup is not claimed as Nexus usage.

## Licence

[MIT](LICENSE).
