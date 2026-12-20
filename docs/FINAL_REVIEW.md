# Teddy K Books — final demo review

Developer: Charon Maseka  
Review date: 20 December 2026 (SAST)  
Reviewed application snapshot: `d4f3cd7e93d5c7a35f28c498d272261cf5dd34f2`  
Release-readiness pass: 20 December 2026 (later) — see `NEXUS_LOG.md` for the commit  
Live app: https://teddy-k-books.vercel.app

## Submission decision

The recorded demo focuses on the core web application: business profile, receipt extraction and owner confirmation, duplicate handling, cash overview, invoices with PDF download, and federal/Texas deadline reminders.

Web pay-statement creation and PDF download (PDF-only, no email controls) are enabled as a demo candidate, **confirmed only after its hosted save → PDF check passes**. If that check is not verified by 01:00 SAST, set `TKB_ENABLE_PAY_STATEMENTS=false`, leave pay statements out of the demo, and record the core web application.

Meta WhatsApp receipt capture, invoice-email approval and pay-statement email remain implemented extensions awaiting live end-to-end validation. WhatsApp is disabled for this demo (`TKB_ENABLE_WHATSAPP=false`) and document-email delivery is outside the live demonstration. Stop QR, new-number, WhatsApp account and business-account onboarding work for this submission.

Describe the extension this way:

> I have implemented the Meta WhatsApp integration pathway for receipt capture and invoice approval. The live business-number onboarding and end-to-end delivery are not validated in this demo. Today I am showing the working web workflow; WhatsApp is the next integration to complete.

Do not stage a successful WhatsApp conversation or call an unverified flow production-ready.

## Review findings

| Area | Result and limits |
| --- | --- |
| Public deployment | The landing page loaded in a fresh cloud browser during this review. This does not verify authenticated features. |
| Sign-in | Owner screenshots showed a Books magic-link email delivered through Resend and access to Settings. No new sign-in was requested in this review. |
| Receipt workflow | Source has editable review fields, explicit confirmation, duplicate-choice handling and a dashboard refresh. The owner previously demonstrated extraction, save and duplicate warning locally. A hosted rehearsal remains necessary. |
| Cash overview | Code caps the suggested set-aside at zero for nonpositive surplus. Linked expenses are excluded from cash-out totals. Cash surplus is labelled separately from profit. The current rate is fixed at 25%; rate editing is not implemented. |
| Deadline display | Home uses separate overdue and coming-up groups. Deadline source links and checked dates are rendered. This review did not revalidate every tax rule. |
| Invoice demo | Implementation and prior screenshots include invoice totals, recorded payments and PDF output. Download one current PDF during the hosted rehearsal. Do not claim invoice email delivery unless actually demonstrated. |
| Web pay statements (PDF-only) | Pages, creation action and PDF route work independently of WhatsApp; email controls are hidden and email server actions are guarded by `TKB_ENABLE_PAY_STATEMENT_EMAIL` (default off). Local tests cover 2,000.00 − 300.00 = 1,700.00, the draft-labelled PDF, flag independence and blocked email actions; local production probes show sign-in redirects. On 21 December the `/pay-statements/new` page and the signed-in sidebar layout were changed to read flags after `await connection()` (fixing a build-time prerender that baked a static 404 and a sidebar without “Pay statements” when built with the flag off). A read-only anon probe returned `42501 permission denied` for `payroll_employees`, `pay_statements` and `pay_statement_lines`, so the three `0008` tables exist and carry no `anon` grant. | The authenticated production save → PDF rehearsal has not been run (no Vercel or browser access in this session, and no sign-in session). Hosted RLS policies and `authenticated`/`service_role` grants were not directly inspected. Production still needs the flags set in Vercel Production and a redeploy of the latest `main`. |
| Feature gates | `lib/features.ts` enables features only when the matching environment value is exactly lowercase `true`. `TKB_ENABLE_PAY_STATEMENTS` is independent of WhatsApp; `TKB_ENABLE_PAY_STATEMENT_EMAIL` defaults off. Production probes on 21 December: before the fix, `/pay-statements/new` was a cached static 404 and the sidebar had no Pay statements item (built without the flag at build time); after `70eff82` auto-deployed, the new code is live but all pay-statement routes still stream the disabled/not-found state, so `TKB_ENABLE_PAY_STATEMENTS` is not `"true"` in the Vercel Production runtime. Vercel values were not read or changed in this session. |
| Automated checks | Release-readiness pass: 237/237 tests passed; lint, TypeScript and production build passed; local production probes confirmed sign-in redirects and hidden webhooks. Migration repair separately reports 143/143 reconstructed-database checks. Hosted authenticated flows were not executed here. |
| Minor copy | Fixed: the Home empty-invoice state now points to “New invoice” on the Invoices page instead of saying invoices/PDFs are planned. Pay-statement placeholder examples are fictional (DEMO-001, Demo deduction 300.00) and the PDF carries a DRAFT label. |
| Repository visibility | The connected GitHub metadata showed the repository private. Change it to public for submission after reviewing the scan scope below. |
| Nexus disclosure | Verified build sessions and unverified later sessions remain distinguished. No private Analytics or Savings evidence was inspected or reclassified. |

## Git-history credential-pattern review

The freeze review scanned all 45 commits reachable through `d4f3cd7` (295 text blobs) and found no credential values; 18 loose assignment matches were empty `.env.example` fields.

The release-readiness pass re-scanned after its code and documentation changes:

- Enumerated all reachable refs: `refs/heads/main`, `refs/remotes/origin/main`, `refs/remotes/origin/HEAD` (remote-tracking refs resolve to the same history).
- Enumerated all 46 commits reachable from `HEAD` at scan time and every reachable blob.
- Read and checked all 306 distinct blobs: 300 text, 6 binary skipped (favicon, three fictional receipt JPEGs, design mockup, logo). No oversized blobs were skipped.
- Scanned 137 tracked working-tree files (6 binary skipped) so uncommitted edits were covered before commit.
- Checked private-key markers, GitHub/AWS/Fireworks/Resend/OpenAI-style/Anthropic/Slack/Google/Supabase prefixes, Twilio SIDs, JWT literals, credential-bearing Postgres URLs, Svix secrets and same-line secret assignments.
- Result: **0 findings**. A looser earlier rule that allowed newlines inside an assignment matched 19 empty `.env.example` placeholders across history (the matched “value” was the next variable name); none contained a credential.
- The final documentation commit containing this update was re-scanned after commit and added no findings.
- Excluded: six binary assets (no OCR/binary-content scan), unreachable/dangling objects, reflog/stash, untracked or ignored local files such as `.env.local`, service-side configuration, and anything not fetched from the remote. This is a pattern-based repository review, not Gitleaks, provider validation or a guarantee of absence of every possible secret.
- Credentials and matched raw values were not printed or committed.

## Final deployment settings

In the Teddy K Books Vercel project (Production), set these exact lowercase values and redeploy:

```text
TKB_ENABLE_WHATSAPP=false
TKB_ENABLE_PAY_STATEMENTS=true
TKB_ENABLE_PAY_STATEMENT_EMAIL=false
```

Do not set `TKB_ENABLE_PAY_STATEMENTS=true` until the database check and hosted save → PDF check below pass. If the hosted save → PDF path is not verified by 01:00 SAST, set `TKB_ENABLE_PAY_STATEMENTS=false`, leave pay statements out of the demo, and record the core web application.

**Database check before enabling pay statements:** the pages need migration `0008_pay_statements.sql`, which creates the tables `payroll_employees`, `pay_statements` and `pay_statement_lines` with RLS and grants. It depends on `businesses` (`0001`) and `public.set_updated_at()` (`0002`). Check in the Supabase Table Editor that all three tables exist, or run:

```sql
select table_name from information_schema.tables
where table_schema = 'public'
  and table_name in ('payroll_employees', 'pay_statements', 'pay_statement_lines');
```

Three rows means `0008` is applied. A read-only anon probe on 21 December returned `401` / `42501 permission denied` for all three tables, which shows they exist and that `anon` has no grant; a service-role probe was blocked by the session's auto-mode permission classifier, so hosted RLS policy and `authenticated`/`service_role` grant state was not directly inspected. The PDF-only flow does not query the email tables from `0007`.

**Hosted save → PDF check:** after deploying with the flags above, sign in, open Pay statements → New statement, enter Alex Demo / DEMO-001 / gross 2000.00 / Demo deduction 300.00, tick the deduction-completeness confirmation, leave hours, rate and YTD blank, save, confirm the statement shows gross $2,000.00, deductions $300.00 and net $1,700.00, and download the PDF (it should be labelled DRAFT with the employer-supplied-figures disclaimer). Confirm no email controls are visible. If any step fails, set `TKB_ENABLE_PAY_STATEMENTS=false`, redeploy and leave pay statements out of the recording.

**Books-only configuration and removal after judging:** all changes are confined to the Teddy K Books repository, its Supabase project and its Vercel project. Supabase Auth's Books SMTP sign-in stays enabled — it is separate from the gated document-email webhook. Do not change Akanya, shared DNS, Resend keys, billing or account infrastructure. After judging, set the three flags to `false` (or remove them) and redeploy to hide pay statements and keep WhatsApp/document email off; delete the `META_*` variables if WhatsApp is not being pursued. Existing migrations and records can stay in place; dropping `payroll_employees`, `pay_statements`, `pay_statement_lines`, `whatsapp_*` or `email_drafts`/`outbound_emails` is optional and only if the owner wants the demo data removed.

## Five-minute rehearsal before recording

1. Use the submitted production URL. Sign in with a fresh magic link in the same browser and reach the dashboard.
2. Use fictional Maple & Main Bakery data. Download one of the existing fictional receipts from [docs/demo/receipts](demo/receipts), upload it, review the extracted date/vendor/amount/category, edit one field and confirm.
3. Check that cash out changes by the saved amount. Re-upload the same image and show the duplicate warning; cancel or deliberately link the same expense and confirm it does not count twice.
4. Open a fictional invoice, check line totals, download its PDF and show its contents. Record a payment only if you want to demonstrate payment recording; an invoice alone is not cash received.
5. Open Calendar, show an official source and checked date, explain partial payroll coverage, and tick off one task.
6. If the hosted save → PDF check passed: Pay statements → New statement → Alex Demo / DEMO-001 / gross 2000.00 / Demo deduction 300.00 → confirm deductions complete → save → show gross $2,000.00, deductions $300.00, net $1,700.00 → Download PDF. Confirm no email controls appear.
7. Confirm no WhatsApp setup appears (Settings shows no WhatsApp section; the Meta webhook returns 404). Close personal tabs, notifications and credential consoles before recording.

A failure in steps 1–5 (or step 6 when pay statements are enabled) is a demo blocker to resolve. Successful local tests alone do not replace this hosted rehearsal.

## Recording sequence — aim for four minutes

| Time | What I show | What I explain |
| --- | --- | --- |
| 0:00–0:25 | Dashboard | Owner-run US businesses juggle receipts, invoices and filing dates across different tools. Teddy K Books brings those everyday tasks together. |
| 0:25–0:55 | Brief architecture or repository | Next.js, Supabase, Fireworks receipt extraction and explicit owner approval. Explain one evidenced Nexus task: foundation/onboarding or the federal/Texas engine, using the actual build log. |
| 0:55–2:05 | Upload a fictional receipt, review, edit, confirm; then repeat upload | AI extracts a draft. The owner checks it before an expense is saved. Duplicate handling protects the cash view. |
| 2:05–2:35 | Invoice and downloaded PDF | Create or open a fictional invoice and show usable output. Recorded payments drive cash in. |
| 2:35–3:00 | Web pay statement and PDF (if verified) | Employer-supplied figures only: the app formats them and computes net pay; it does not calculate tax, run payroll, file returns or move wages. Skip this row if the hosted check did not pass. |
| 3:00–3:25 | Calendar and official-source link | Deadlines are calculated by the rules engine with sources; AI does not invent filing dates. Other states and payroll have stated limits. |
| 3:25–3:40 | README integration-extension note | Explain the Meta WhatsApp pathway as implemented but awaiting live end-to-end validation; WhatsApp and document-email delivery are outside this demo. |
| 3:40–4:00 | Dashboard or evidenced build session | Say “My favorite feature about Fireworks Nexus is…” and give a real example from the build. Close with the outcome for the owner. |

Record in my own voice. Use the models and observations actually recorded; do not claim measured speed or savings without evidence.

Suggested closing:

> My favorite feature about Fireworks Nexus is Auto routing. During this build, the log captured DeepSeek for routine work and Kimi for the calendar step. It helped me move between the interface and the rules engine. The result is a bookkeeping workflow where the owner stays in control of what gets saved.

## Submission items

- Public repository and MIT licence, current README, honest AI/prior-work disclosure.
- One demo video: aim for four minutes; the recorder stops at five. My own human narration is required.
- Project overview at most 180 characters. Suggested text:

> Teddy K Books helps owner-run US businesses turn receipts into reviewed expenses, create invoice PDFs, and track cash and sourced federal/Texas filing reminders.

- Builder: Charon Maseka. Track: Startup. Coding agent: Claude Code; disclose ChatGPT/Codex review/documentation assistance. Model category: Nexus Auto, open + closed.
- Private Nexus Account ID and both registered-account screenshots: Analytics → Usage (build-week dates, total tokens, model names), and Savings (last seven days). Keep Account ID visible; hide keys, email and billing details.
- Social profiles or mark accounts I do not have.
- Complete “I'm ready to submit”, then Submit. Save the submitted version and confirmation.

Official deadline: **21 December 2026, 04:59 UTC / 06:59 SAST**.

Sources checked during this review:
- https://ultra-fast-buildathon.fireworks.ai/rules
- https://ultra-fast-buildathon.fireworks.ai/what-to-submit
