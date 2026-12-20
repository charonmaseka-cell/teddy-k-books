# Teddy K Books — final demo review

Developer: Charon Maseka  
Review date: 20 December 2026 (SAST)  
Reviewed application snapshot: `d4f3cd7e93d5c7a35f28c498d272261cf5dd34f2`  
Live app: https://teddy-k-books.vercel.app

## Submission decision

The recorded demo focuses on the core web application: business profile, receipt extraction and owner confirmation, duplicate handling, cash overview, invoices with PDF download, and federal/Texas deadline reminders.

Meta WhatsApp receipt capture, invoice-email approval and simple pay statements remain implemented extensions. Live account linking, inbound receipt processing and approved document delivery have not been demonstrated end to end. They are excluded from the live demo and described as the next integration pathway. Stop QR, new-number and business-account onboarding work for this submission.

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
| Feature gates | `lib/features.ts` enables features only when the matching environment value is exactly `true`. Vercel values were not read or changed in this review. |
| Automated checks | The latest application log reports 226/226 tests passed, lint/type/build checks passed. Migration repair separately reports 143/143 reconstructed-database checks. These tests were not rerun in this review. |
| Minor copy | The Home empty-invoice state still says invoices/PDF are the next step even though they exist. This is a copy issue, not evidence the invoice flow is missing. No new application coding was done during this freeze review. |
| Repository visibility | The connected GitHub metadata showed the repository private. Change it to public for submission after reviewing the scan scope below. |
| Nexus disclosure | Verified build sessions and unverified later sessions remain distinguished. No private Analytics or Savings evidence was inspected or reclassified. |

## Git-history credential-pattern review

- Enumerated all listed Git refs: only `refs/heads/main`.
- Enumerated all 45 reachable commits through `d4f3cd7`, ending at the initial commit.
- Enumerated every recursive tree without truncation or read failure.
- Read and checked all 295 distinct text blobs, verifying each returned blob SHA.
- Checked private-key markers, common GitHub/AWS/Fireworks/Resend/webhook/API-key prefixes, JWT literals, credential-bearing Postgres URLs and sensitive literal assignments.
- The assignment rule produced 18 matches across historical `.env.example` versions. All were empty assignments whose whitespace matched the next line; none contained a credential value.
- No other candidate matches or unresolved findings.
- Excluded six binary assets: favicon, three fictional receipt JPEGs, the design mockup and the logo. No OCR/binary-content scan was performed.
- Unreachable/deleted refs, local files, service-side configuration and untracked content are outside this scan. This is a pattern-based repository review, not Gitleaks, provider validation or a guarantee of absence of every possible secret.
- Credentials and matched raw values were not printed or committed.

This report and the accompanying freeze edits contain documentation only. Re-scan if application commits or files are added before publication.

## Final deployment settings

In the Teddy K Books Vercel project, set Production values:

```text
TKB_ENABLE_WHATSAPP=false
TKB_ENABLE_PAY_STATEMENTS=false
```

Redeploy to apply them. Verify WhatsApp linking and pay statements no longer appear in the submitted UI. Do not delete the implementation, migrations, existing records, or credentials.

Keep Supabase Auth's Books SMTP setup enabled: it is separate from the gated document-email webhook. Do not change Akanya, shared DNS, Resend infrastructure or existing business keys.

## Five-minute rehearsal before recording

1. Use the submitted production URL. Sign in with a fresh magic link in the same browser and reach the dashboard.
2. Use fictional Maple & Main Bakery data. Download one of the existing fictional receipts from [docs/demo/receipts](demo/receipts), upload it, review the extracted date/vendor/amount/category, edit one field and confirm.
3. Check that cash out changes by the saved amount. Re-upload the same image and show the duplicate warning; cancel or deliberately link the same expense and confirm it does not count twice.
4. Open a fictional invoice, check line totals, download its PDF and show its contents. Record a payment only if you want to demonstrate payment recording; an invoice alone is not cash received.
5. Open Calendar, show an official source and checked date, explain partial payroll coverage, and tick off one task.
6. Confirm no reachable WhatsApp/pay-statement setup appears. Close personal tabs, notifications and credential consoles before recording.

A failure in steps 1–5 is a demo blocker to resolve. Successful local tests alone do not replace this hosted rehearsal.

## Recording sequence — aim for four minutes

| Time | What I show | What I explain |
| --- | --- | --- |
| 0:00–0:25 | Dashboard | Owner-run US businesses juggle receipts, invoices and filing dates across different tools. Teddy K Books brings those everyday tasks together. |
| 0:25–0:55 | Brief architecture or repository | Next.js, Supabase, Fireworks receipt extraction and explicit owner approval. Explain one evidenced Nexus task: foundation/onboarding or the federal/Texas engine, using the actual build log. |
| 0:55–2:05 | Upload a fictional receipt, review, edit, confirm; then repeat upload | AI extracts a draft. The owner checks it before an expense is saved. Duplicate handling protects the cash view. |
| 2:05–2:40 | Invoice and downloaded PDF | Create or open a fictional invoice and show usable output. Recorded payments drive cash in. |
| 2:40–3:10 | Calendar and official-source link | Deadlines are calculated by the rules engine with sources; AI does not invent filing dates. Other states and payroll have stated limits. |
| 3:10–3:30 | README integration-extension note | Explain the WhatsApp pathway and that live business-number onboarding/delivery are outside this demo. |
| 3:30–4:00 | Dashboard or evidenced build session | Say “My favorite feature about Fireworks Nexus is…” and give a real example from the build. Close with the outcome for the owner. |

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
