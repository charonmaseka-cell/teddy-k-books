# Rule implementation notes

Reviewed 2026-12-15. These notes identify corrections and verification work for the supplied build brief. They are not a complete audit of US federal or Texas requirements.

The original brief is retained in `BUILD_BRIEF.md`. The corrections below supersede its corresponding assumptions and test expectations.

## 1. Texas taxable-entity applicability

A sole proprietorship that is not organised with limited liability is not a Texas franchise-tax taxable entity. A single-member LLC can be a taxable entity even when it uses Schedule C federally. General partnerships owned entirely by natural persons also have an exclusion, subject to the state's conditions.

**Implementation:** determine taxable-entity status before applying revenue thresholds or selecting PIR versus OIR. Replace the brief's test expecting an OIR for an ordinary sole proprietorship with a test expecting no Texas franchise/PIR/OIR obligation. This does not remove separately applicable sales-tax tasks.

Sources:
- https://comptroller.texas.gov/taxes/franchise/faq/taxable-entities.php
- https://comptroller.texas.gov/forms/05-915.pdf

## 2. Payroll scope and deposit thresholds

The $50,000 threshold relates to the applicable lookback period for monthly versus semiweekly deposit schedules. It is not a "$50,000 per quarter" next-day rule.

The next-day rule is triggered by accumulating $100,000 or more in applicable taxes on any day during a monthly or semiweekly deposit period. Employee count alone cannot establish eligibility for a simplified deposit schedule.

**Implementation:** remove the brief's $50,000-per-quarter exclusion wording. Confirm deposit schedule in the profile and keep payroll coverage partial. Do not infer that a business is fully covered from its size or quarterly deposits. Semiweekly, next-day, FUTA and state payroll gaps remain explicitly listed. An unsupported case stays unresolved rather than receiving a complete-coverage label.

Sources:
- https://www.irs.gov/publications/p15
- https://www.irs.gov/businesses/small-businesses-self-employed/employment-tax-due-dates

## 3. Texas first annual report

A newly taxable entity generally has its first annual report deadline on May 15 of the year after it first becomes subject to Texas franchise tax, with the applicable business-day adjustment. Formation in the current or previous year is not, by itself, a reason to suppress the deadline.

**Implementation:** add the date the business became subject to Texas franchise tax to the profile, with an "unknown" option. Formation state and operating state remain separate. Use the first-report rule where the facts are known; otherwise show a confirmation task and official source. Do not represent every business formed last year as having an unknown report date.

Source:
- https://comptroller.texas.gov/taxes/franchise/faq/reports-payments.php

## Checks still required before release

- Validate the Texas threshold for each report year and all applicable exemptions.
- Verify the Texas holiday calendar separately from federal holidays.
- Check federal filing-versus-payment deadlines, extension wording and relief exceptions.
- Confirm estimated-tax applicability rather than treating a default reminder choice as a determination of tax liability.
- Make the Texas demo's date first subject to tax explicit so its first-report behaviour is reproducible.
- Check Form 944 eligibility and contractor information-return applicability.
- Confirm buildathon submission requirements and South African participation/prize eligibility with the organisers.
- Treat audience location as a planning assumption, not a verified event fact.

A source's last-checked date is updated only when that source and the implemented rule have actually been reviewed.
