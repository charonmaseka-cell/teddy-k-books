# Teddy K Books: Build Brief

> Final submission decision (20 December): the recorded demo is the core web workflow. WhatsApp and pay-statement integration live validation is deferred; do not create a business number/account for this submission. Keep their production flags off and follow [the final review](docs/FINAL_REVIEW.md). The historical build plan below is not a live verification record.

Fireworks Ultra-Fast Buildathon · Startup track · Nexus Auto (open + closed weights)
Written 15 December 2026 · Owner: Charon Maseka

---

## 1. The one-line pitch

**Books and compliance for US small businesses, in one place, so no IRS or state deadline slips past you.**

Small business owners juggle invoices in Word, receipts in a shoebox and deadlines in their head: quarterly estimated taxes, Form 941 every quarter, 1099s and W-2s by January 31, a state report on a date that depends on where they formed. Accounting packages are built for bookkeepers. Teddy K Books is built for the owner.

## 2. Hackathon facts and house rules that shape the build

| Fact or rule | What it means for us |
| --- | --- |
| Deadline: **Mon 21 Dec, 07:59 UTC = 09:59 SAST** on HackerSquad | We aim to submit **Sunday 20 Dec evening (SAST)**. Monday morning is only a safety margin. |
| Submissions open Fri 18 Dec | Submit a first version Friday or Saturday if edits are allowed. |
| New project, started during build week, built with Nexus | Fresh repo. No code copied from any existing tool. |
| Startup track judging: Nexus use, technical execution, **could customers use it tomorrow** | Deployed, sign-up works, core flow works end to end on real inputs. |
| Judges and audience are mostly American | US rules, US dollars, US date format (MM/DD/YYYY) in the UI. |
| Video in four parts, including "My favorite feature about Fireworks Nexus is…" | Keep `NEXUS_LOG.md` from day one (section 10). |
| **Public GitHub repository required** | Create it **private** on day 1, push from the start so history shows it was built this week, switch to **public** just before submitting. MIT licence and a README. |
| Material AI assistance must be disclosed; builder must be able to explain the code | README "How this was built" section: Claude Code + Codex via Nexus, brief drafted with Claude chat. Charon reads every step summary. |
| Prior work must be identified | README: the idea comes from the builder's own internal books tool; no code was reused. |
| Each builder submits a **private, redacted Nexus dashboard screenshot** | Take it Sunday before submitting; redact keys and email. |
| Token count, spend and savings earn **no** judging points | The video's Nexus section is about how Nexus helped build, not cost numbers. |
| **No Teddy K Group private data, ever** | No real company names, registration or tax numbers, client names, invoices, amounts, bank details, emails or documents in code, seed data, tests, screenshots or the video. All demo data is invented. |

## 3. Who it's for

- **Primary:** owner-run US small businesses with 0–10 staff: sole proprietors, LLCs (single- or multi-member) and small corporations. Calendar tax year.
- **Not in MVP:** fiscal-year filers, farmers/fishermen special rules, nonprofits, businesses with payroll over $50,000 per quarter in deposits (next-day deposit rules).

## 4. Scope

| Keep for submission | Simplify or defer |
| --- | --- |
| Business onboarding and a personalised deadline calendar | One fully checked state pack (**Texas**); every other state is owner-entered dates |
| Invoices, PDF download and payment recording | Recurring invoices and advanced accounting |
| Receipt photo → AI extraction → owner confirmation | Bank statement PDF/CSV import (first thing cut; stretch only) |
| Cash overview and upcoming tasks | South African jurisdiction pack |
| Official source link, "last checked" date and a short written explanation for each deadline | AI-generated tax explanations |

**The core demo moment:** upload a receipt photo, correct what the model extracted, confirm it, and watch the dashboard update.

### 4.1 Onboarding (business profile)

Ask legal structure and tax treatment **separately**. State obligations depend on legal structure; federal obligations depend on tax treatment. An LLC can be taxed as an S corp, and the app must handle that.

1. Business name, **state of formation**, and **state where it does business** (asked separately, per `docs/RULE_NOTES.md` §3).
2. **Legal structure:** sole proprietorship · LLC · corporation · general partnership · limited partnership. For a general partnership only: "Is it owned entirely by natural persons?" (decides Texas franchise-tax taxable-entity status, `docs/RULE_NOTES.md` §1).
3. **Federal tax treatment:** Schedule C (sole prop or single-member LLC, disregarded) · partnership (Form 1065) · S corporation (Form 1120-S) · C corporation (Form 1120). Only show combinations that are valid for the chosen legal structure.
4. **Personal estimated tax reminders:** "Do you (the owner) make quarterly estimated tax payments?" Yes / No / Not sure. Default *Yes* for Schedule C; ask for partners and S corp shareholders; hide for C corps (which get corporate estimates instead). "Not sure" shows the reminders with a "confirm with your CPA" tag.
5. **Employees:** none / yes. If yes: do you use a payroll provider (Gusto, ADP, etc.)? File Form 941 quarterly or Form 944 annually? Deposit schedule monthly or semiweekly?
6. Pays independent contractors (1099-NEC)?
7. Collects sales tax? Filing frequency.
8. Texas only, and only if the business is a franchise-tax taxable entity (not an ordinary sole proprietorship; not a general partnership owned entirely by natural persons): is annualized total revenue above the no-tax-due threshold ($2.65M for 2026 and 2027 reports)? And when did the business first become subject to Texas franchise tax (date, or "I don't know")?

### 4.2 Calendar

Generated from the profile for the next 12 months. Each item shows: deadline, what to file and where, **official source link**, **last checked date**, a short written explanation (from the rules pack, not generated), and status: upcoming, due soon (≤14 days), overdue, done. The owner ticks items off and can override any date.

### 4.3 Invoices

Customers, line items, numbering, PDF download, status (draft, sent, paid, overdue), record a payment. Business details and payment instructions from the profile appear on the PDF.

### 4.4 Expenses with receipt AI

Upload a receipt photo or PDF. A Fireworks-hosted open-weight vision model extracts date, vendor, amount and a suggested category (advertising, car and truck, contract labor, insurance, legal and professional, office, rent, supplies, travel, meals, utilities, other). The owner reviews, corrects and confirms before saving. **Nothing is saved unconfirmed.**

**Duplicates:** hash every uploaded file and warn if the same file was uploaded before. Before saving any expense, warn if one already exists with the same amount, a date within 3 days and a similar vendor. If bank import is built later, imported transactions must run the same check against receipt-captured expenses, and the owner chooses "same expense, link them" or "different, keep both".

### 4.5 Cash overview

- **Cash in:** payments recorded against invoices. **Cash out:** confirmed expenses.
- Label the difference **"Cash surplus"**, not profit, until proper accounting treatment is defined.
- **Tax set-aside estimate:** a percentage of cash surplus the owner sets (default 25%), labelled as an estimate and not tax advice.
- Unpaid invoices, and the next five deadlines.

### 4.6 Approved scope additions (18 December 2026)

These additions were approved by Charon and extend the MVP. They keep the existing stack (Next.js, Supabase, Vercel, Fireworks) and add Meta WhatsApp Cloud API (Graph API) and Resend (transactional email, server-only).

**WhatsApp connection (4.6.1).** Settings lets an owner link a WhatsApp number to their authenticated business with an expiring, single-use verification code. Messaging the business number alone does not authorise access. One active business per linked number. Unknown senders get setup instructions and no business information. A public HTTPS webhook verifies Meta `X-Hub-Signature-256` against the App Secret on the raw body (never disabled) and answers the GET verification handshake with the configured verify token. Incoming message IDs and processing state are persisted so retries cannot duplicate records or repeat actions. Webhooks are acknowledged promptly; slower extraction and document work runs after the response.

**Receipt capture through WhatsApp (4.6.2).** Owner sends a receipt photo → verified owner/business resolved → media downloaded with type and size checks → existing Fireworks extraction reused → draft summary (date, vendor, amount, currency, category) → corrections allowed → `SAVE R-014` / `CANCEL R-014`. Expenses are saved only after explicit approval and appear in the same Expenses list and dashboard. Duplicate detection is reused; WhatsApp recompression means file hashes alone are insufficient. Unreadable amounts or unsupported currencies are never treated as valid USD expenses. Drafts are business-scoped and expire; temporary media has a cleanup policy. The web receipt-capture flow is unchanged.

**Invoice approval and email (4.6.3).** WhatsApp command: "Email invoice INV-0001 to Riverbend Cafe." Uses the existing invoice and saved customer record; ambiguous invoice or customer gets a clarifying question. Prepares the PDF, exact recipient, subject and body with a draft ID (`I-014`). Owner replies `SEND I-014` or `CANCEL I-014`. Approval applies to that exact document version (PDF SHA-256), recipient and email content; any change invalidates it. Sending happens once via Resend with a persistent send state and provider idempotency key. Draft → approved → queued → sent → delivered / failed states are recorded where supported; a queued email is never described as delivered. Sending history is shown in the web app. Direct customer delivery through WhatsApp is out of scope.

**Simple pay-statement generator (4.6.4).** A "Pay statements" section formats employer-supplied payroll figures. It does not determine withholding, run payroll, file returns or transfer wages. Manual entry: employee name and reference, pay period start/end, payment date, gross earnings and breakdown, hours and rate where applicable, individually labelled tax and other deductions, optional YTD figures only when supplied or supported by recorded history. Net pay = gross earnings − employee deductions, computed with exact money arithmetic. Missing deductions never silently become zero: the owner confirms the deduction list is complete. Inconsistent totals are rejected. Draft PDF states "Payroll figures supplied by the employer. Tax calculations are not performed by Teddy K Books." Statements stay draft until approved. A linked owner can request "Prepare Alex's December pay statement from the saved payroll figures." Before emailing, the exact PDF, employee recipient and email text are shown and approved for that document version. Generating or emailing a statement never marks wages paid or adds an expense.

**Data and access (4.6.5).** Migrations in sequence with explicit grants (`authenticated`, `service_role`, never `anon`) and RLS. Persist linked numbers, incoming messages, drafts, approvals, document versions and sending attempts. Every lookup is scoped to the verified business; server-side privileged access does not bypass ownership checks. Receipt text and WhatsApp messages are untrusted input: the model may interpret, application code validates IDs, ownership, amounts and permitted actions. Credentials, private documents and message contents stay out of logs and source control.

### Out (say so in the video, don't build)

Payroll calculations, tax withholding, W-2/1099 generation, filing with the IRS or a state, bank feeds, multi-user/accountant access, sales tax calculation, multiple currencies, fiscal years, direct WhatsApp delivery of documents to customers or employees (WhatsApp is an owner channel; email is the sending channel).

### Stretch (only if Friday is green)

Email reminders (7 days and 1 day before); bank statement CSV import with the duplicate check above; the South African rules pack.

## 5. Tech stack

Boring and fast. Claude Code may propose changes, but must ask first.

- **Next.js (App Router) + TypeScript + Tailwind**, deployed on **Vercel**.
- **Supabase**: Postgres, auth (email magic link), storage for receipts. Row-level security so each business sees only its own data.
- **Fireworks API** (OpenAI-compatible) for receipt extraction with an open-weight **vision-capable** model. Check the Fireworks catalog at build time; keep the model ID in one config value. Test it on three receipts on day 1 before building the UI around it.
- **PDF invoices:** `@react-pdf/renderer` or similar, server-side.
- **Tests:** Vitest. Codex writes and runs most tests.

Secrets live in `.env.local` and Vercel env vars only. `.env*` is in `.gitignore` from the first commit.

## 6. Compliance engine

A pure TypeScript module, `lib/compliance/`, with no database or UI code, fully unit tested. Input: business profile + today's date. Output: obligations with due dates.

### 6.1 Structure

- A jurisdiction is a **rules pack**: `us-federal`, `us-tx` now; others later.
- **Each pack has its own business-day rule and holiday calendar.** Never apply one pack's rule to another's dates. Owner-entered dates for other states are shown exactly as entered.
- Every rule carries: `key`, `title`, `appliesWhen(profile)`, `dueDates(year)`, `sourceUrl`, `lastChecked` (ISO date), `explanation` (2–3 plain sentences), and a `coverage` flag: `complete` or `partial`.

### 6.2 Federal business-day rule (IRC §7503)

A due date on a Saturday, Sunday or legal holiday moves to the **next** business day. Legal holidays are federal holidays **plus** D.C. Emancipation Day (April 16; observed Friday April 15 if the 16th is a Saturday, Monday April 17 if a Sunday).

Federal holidays as rules, not a list: New Year's Day (Jan 1), MLK Day (3rd Mon Jan), Washington's Birthday (3rd Mon Feb), Memorial Day (last Mon May), Juneteenth (Jun 19), Independence Day (Jul 4), Labor Day (1st Mon Sep), Columbus Day (2nd Mon Oct), Veterans Day (Nov 11), Thanksgiving (4th Thu Nov), Christmas (Dec 25). Fixed dates on Saturday are observed Friday, on Sunday observed Monday.

### 6.3 Federal rules (keyed on tax treatment)

| Obligation | Applies when | Due (calendar year) |
| --- | --- | --- |
| **Form 1040-ES** personal estimated tax | Owner answered Yes or Not sure (4.1 item 4) | Apr 15, Jun 15, Sep 15, Jan 15 of next year |
| **Corporate estimated tax** | C corp | Apr 15, Jun 15, Sep 15, Dec 15 |
| **Form 1065** + K-1s | Partnership treatment | Mar 15 |
| **Form 1120-S** + K-1s | S corp treatment | Mar 15 |
| **Form 1040 with Schedule C** | Schedule C treatment | Apr 15 |
| **Form 1120** | C corp | Apr 15 |
| **Extension (Form 7004 / 4868)** | All | A note on the return item, same day |
| **Form 941** | Employer, quarterly filer | Apr 30, Jul 31, Oct 31, Jan 31 |
| **Form 944** | Employer, annual filer | Jan 31 |
| **Form 940** (FUTA annual return) | Employer | Jan 31 |
| **Payroll tax deposits** | Employer, monthly depositor | 15th of the following month |
| **W-2s to employees and SSA** | Employer | Jan 31 |
| **1099-NEC to contractors and IRS** | Pays contractors | Jan 31 |

### 6.4 Payroll coverage is partial

Payroll items have `coverage: "partial"`. The calendar shows a visible "Payroll: partial coverage" banner listing what is **not** tracked: semiweekly deposit dates, the next-day deposit rule for large liabilities, quarterly FUTA deposits (required when FUTA liability is over $500), and all state payroll and unemployment filings. If the owner uses a payroll provider, payroll items are labelled "Usually handled by your payroll provider: confirm". A disclaimer is not a substitute for listing the gaps.

### 6.5 Texas pack (`us-tx`), the one fully checked state

Texas rule: a due date on a Saturday, Sunday or legal holiday moves to the **next** business day.

**Taxable-entity status first (per `docs/RULE_NOTES.md` §1).** The franchise tax report, PIR and OIR apply only to a Texas franchise-tax **taxable entity**. Determine taxable-entity status before applying the revenue threshold or choosing PIR versus OIR:
- An ordinary **sole proprietorship** (not organised with limited liability, e.g. not an LLC) is **not** a taxable entity: no franchise tax report, no PIR and no OIR.
- A **general partnership owned entirely by natural persons** is generally excluded (subject to the Comptroller's conditions): no franchise tax report, no PIR and no OIR.
- LLCs (including single-member LLCs taxed under Schedule C), corporations, limited partnerships, and general partnerships not owned entirely by natural persons are taxable entities.

| Obligation | Applies when | Due |
| --- | --- | --- |
| **Franchise tax report** (EZ or Long Form) **plus PIR or OIR** | Taxable entity; revenue above the no-tax-due threshold | May 15 |
| **Public Information Report (PIR) only** | Taxable entity; revenue at or below threshold; legal structure is corporation, LLC or limited partnership | May 15 |
| **Ownership Information Report (OIR) only** | Taxable entity; revenue at or below threshold; other taxable entities (e.g. a general partnership not owned entirely by natural persons) | May 15 |
| **Sales tax return** | Collects sales tax (applies regardless of franchise-tax taxable-entity status) | 20th of the month after the period (monthly, quarterly or annual per profile) |

**First annual report (per `docs/RULE_NOTES.md` §3).** A newly taxable entity's first annual report is generally due May 15 of the year after it first became subject to Texas franchise tax, with the same business-day adjustment. Formation in the current or previous year is not, by itself, a reason to suppress the deadline. Use the "date became subject to Texas franchise tax" answer from the profile (with an "unknown" option): where the date is known, apply the first-report rule; where it is unknown, show a confirmation task with the official source rather than inventing a date. Source: comptroller.texas.gov (franchise tax and due dates pages).

### 6.6 BOI note (not an obligation)

US-created companies are exempt from FinCEN beneficial ownership (BOI) reporting under FinCEN's final rule effective August 14, 2026. Show once as "You don't need to file this anymore", with the official link (fincen.gov/boi) and "Last checked: Dec 15, 2026".

### 6.7 Required tests (minimum)

- Form 941 for Q4 2026 is due **Feb 1, 2027** (Jan 31 is a Sunday).
- Form 941 for Q2 2027 is due **Aug 2, 2027** (Jul 31 is a Saturday).
- Forms 1065 and 1120-S for 2026 are due **Mar 15, 2027**; Forms 1040 and 1120 for 2026 are due **Apr 15, 2027**.
- 4th-quarter 2026 personal estimated tax is due **Jan 15, 2027**.
- Emancipation Day: when April 15, 2023 was a Saturday and April 16 a Sunday (observed Monday the 17th), the return was due **Tuesday, April 18, 2023**.
- Texas: the 2027 franchise/PIR due date is **Monday, May 17, 2027** (May 15 is a Saturday).
- An **LLC taxed as an S corp** in Texas, under the threshold, with employees: gets 1120-S, 941s, 940, W-2s and a **PIR** (not OIR, not a franchise tax report); gets 1040-ES only if the owner said Yes or Not sure; gets no BOI item.
- An ordinary **sole proprietorship** in Texas (not an LLC, so not a franchise-tax taxable entity) gets **no** franchise tax report, PIR or OIR (per `docs/RULE_NOTES.md` §1). A sales tax return still applies if the owner collects sales tax.
- A **general partnership owned entirely by natural persons** in Texas gets **no** franchise tax report, PIR or OIR; a general partnership **not** owned entirely by natural persons, under the threshold, is a taxable entity and gets an **OIR**, not a PIR.
- A Texas taxable entity whose "date became subject to Texas franchise tax" is unknown gets a confirmation task with the official source, not an invented date.
- A state not in a pack: owner-entered date is returned unchanged, even on a weekend.

## 7. Data model (starting point)

- `businesses` (profile fields from 4.1, owner user id)
- `customers` (business_id, name, email, address)
- `invoices` (business_id, customer_id, number, issue_date, due_date, status, totals) + `invoice_lines`
- `payments` (invoice_id, date, amount)
- `expenses` (business_id, date, vendor, amount, category, source_file, file_hash, extracted_by_ai, confirmed, linked_expense_id)
- `obligation_status` (business_id, obligation_key, period, status, done_at, override_date). Obligations are computed by the engine, not stored.

## 8. Demo data

A seed script that creates **"Maple & Main Bakery LLC"** (fictional): Austin, Texas; legal structure **LLC**; tax treatment **S corp**; calendar year; revenue under the Texas threshold (so: **PIR**); two W-2 employees (quarterly 941, monthly depositor, no payroll provider); two 1099 contractors; collects Texas sales tax monthly; owner makes personal estimated payments. Six months of invoices and confirmed expenses, plus three sample receipt images we make ourselves for the live demo. Everything invented.

## 9. Product copy rules

- "Cash surplus", never "profit".
- Every deadline: "Check with the IRS, the Texas Comptroller or your CPA." The app reminds; it does not give tax advice.
- Dates in MM/DD/YYYY, money in USD.

## 10. How we use Nexus (and record it for the video)

- **Claude Code** (via `nexus claude`, Nexus Auto) is the main builder.
- **Codex** (via `nexus codex`) reviews and writes tests, on its own branch or after Claude's step is committed. The two never edit the same files at once.
- Commit after every working step.
- **`NEXUS_LOG.md`**: after each session, a few lines on what was built, which models Nexus Auto routed to (if visible), how fast it felt, anything surprising.
- Set a daily spend cap in Nexus settings before starting.

## 11. Day-by-day plan (SAST)

| Day | Build (Claude Code) | Review (Codex) | Charon |
| --- | --- | --- | --- |
| **Tue 15** | Private GitHub repo, CLAUDE.md, NEXUS_LOG.md, Next.js + Supabase + auth, onboarding (4.1). Quick test of the vision model on 3 receipts | — | Create Supabase + Vercel projects, add env vars. Ask in Discord (19:00 build stream) whether South Africa is eligible |
| **Wed 16** | Compliance engine (federal + Texas) + calendar UI | Engine tests (6.7) | Spot-check the calendar against the IRS 2027 tax calendar and the Texas Comptroller pages |
| **Thu 17** | Invoices + PDF + payments | Review invoices, test totals | Send yourself a test invoice |
| **Fri 18** | Receipt AI + duplicate checks, cash overview, deploy to production | End-to-end test pass | Try it on real receipts. Create the HackerSquad entry |
| **Sat 19** | Fixes only, demo seed, README. **Feature freeze 18:00** | Final review | Record screen clips |
| **Sun 20** | — | — | Voiceover, edit, upload, Nexus screenshot, repo → public. **Submit by 20:00 SAST** |
| Mon 21 | — | — | Final cutoff 06:59 SAST (04:59 UTC); no later safety margin |

## 12. Video plan (four required parts)

1. **Problem and who it's for** (~30s): the shoebox of receipts, quarterly deadlines, the state report nobody remembers, the BOI confusion.
2. **Design and how we built it with Nexus** (~60s): rules packs vs app, Claude Code building and Codex reviewing through Nexus Auto, a moment from NEXUS_LOG.md.
3. **Live demo on a real input** (~60–90s): sign up as an LLC taxed as an S corp in Texas, see the calendar (including the May 17 shift and PIR), snap a real receipt, fix one field, confirm, watch the cash overview update; issue an invoice.
4. **"My favorite feature about Fireworks Nexus is…"** (~20s) with a concrete example from the build.

## 13. Acceptance checklist before submitting

- [ ] A new user can sign up on the live URL and reach a filled calendar in under 2 minutes.
- [ ] All 6.7 tests pass.
- [ ] Every calendar item has a working source link and a last-checked date.
- [ ] Payroll partial-coverage banner shows for employers.
- [ ] An invoice PDF downloads with correct totals.
- [ ] A real receipt extracts correctly most of the time; every field is editable before saving; uploading the same receipt twice triggers the duplicate warning.
- [ ] Dashboard says "Cash surplus".
- [ ] No keys in the repo; `.env*` ignored. No real personal or company data anywhere.
- [ ] NEXUS_LOG.md has an entry for every build day.
- [ ] Repo switched to **public**, with licence and README (what it does, how to run it, how Nexus was used, AI-assistance disclosure, prior-work note).
- [ ] Both private Nexus screenshots ready: Analytics → Usage for build week and Savings for the last seven days; Account ID visible, keys/email/billing hidden.
- [ ] Repo, live app and video links stay up through judging.

## 14. Risks

- **Wrong dates erode trust.** Rules packs with tests, source links and last-checked dates; owner can override any date; Charon spot-checks on Wednesday.
- **Incomplete coverage presented as complete.** `coverage: partial` flag with the gaps listed, not a generic disclaimer.
- **Receipt extraction quality.** Always a review step; test the model on day 1.
- **Running out of time.** Calendar + invoices alone is usable. Receipt AI stays in the demo; everything in "defer" stays deferred.
- **Eligibility.** Fireworks hasn't published eligible locations yet. Ask in Discord and keep the answer in writing.
