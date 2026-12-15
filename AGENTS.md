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
- Vercel and Supabase provisioning are deferred. This setup does not include application code, database migrations or deployments.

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

## Validation

Prioritise meaningful tests for compliance applicability and date boundaries, invoice totals and partial payments, duplicate handling and business isolation. Documentation-only setup needs file verification, not an application test run.

## Repository state

Keep repository visibility private during setup. Public submission and deployment are separate release actions.
