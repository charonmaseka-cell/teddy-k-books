# Engineering conventions

## Project context

Teddy K Books is developed by Charon Maseka for the Fireworks Ultra-Fast Buildathon. Product scope and acceptance criteria are in `docs/BUILD_BRIEF.md`. Source-checked corrections in `docs/RULE_NOTES.md` take precedence over the specific rule examples they identify.

## Build workflow

- Application implementation and automated test development run through a verified Fireworks Nexus connection with Nexus Auto.
- Claude Code is the main implementation tool; Codex handles review and tests.
- Repository planning and configuration are setup work, not evidence of Nexus usage.
- A missing Nexus connection pauses application coding. A normal coding session is not recorded as a Nexus session.
- Record actual activity in `NEXUS_LOG.md`; keep unknown model routing, timings and spend marked unknown.
- Commit completed steps. Separate branches or sequential committed steps prevent simultaneous edits to the same files.
- Stack changes need a project decision before implementation.
- Supabase is provisioned; migrations live in `supabase/migrations/`. Vercel deployment is still pending.

## Implementation standards

- Keep the compliance engine independent of the UI and database.
- Verify applicability, dates and exceptions against official sources before enabling a rule. Tests must follow the verified rule, including corrections to the brief.
- Give federal and Texas packs separate business-day handling and holiday calendars.
- Carry source URL, last-checked date, explanation and coverage on each rule. Missing profile information produces an explicit unresolved task.
- Scope database and storage access to the authenticated business owner. Enable and verify row-level security before storing user records.
- Keep API keys and privileged credentials on the server.
- Store monetary values in integer cents or an exact decimal representation. Invoice totals, payment balances and cash figures need consistent rounding.
- An extracted receipt remains a review draft until confirmed. A saved expense must be confirmed; temporary uploads need a defined private retention and cleanup policy.
- Scope duplicate checks to the current business and allow the owner to resolve warnings.
- Use fictional fixtures. Never commit private business data or private verification evidence.
- Product copy uses USD, MM/DD/YYYY and "Cash surplus". Tax set-aside values are estimates.
- Report implemented behaviour, executed checks and remaining limitations accurately.
- WhatsApp, email and pay-statement rules live in `CLAUDE.md` ("WhatsApp, email and document rules") and brief 4.6. In short: validate Twilio signatures against `TWILIO_WEBHOOK_URL` (or Meta `X-Hub-Signature-256` against `META_APP_SECRET` on the raw body), dedupe inbound messages by provider message id, scope every draft/approval/send to the verified business, bind approvals to the PDF hash, and send each draft at most once with a provider idempotency key.
- Twilio, Meta and Resend clients are server-only (`import "server-only"`). The WhatsApp provider is chosen by `WHATSAPP_PROVIDER` (`twilio` | `meta`, auto-detected when unset) in `lib/whatsapp/provider.ts`; the Meta webhook lives at `/api/webhooks/meta/whatsapp`. Never log message bodies, receipt text or credentials.

## Validation

Prioritise meaningful tests for compliance applicability and date boundaries, invoice totals and partial payments, duplicate handling and business isolation. Documentation-only setup needs file verification, not an application test run.

## Repository state

Keep repository visibility private during setup. Public submission and deployment are separate release actions.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
