# COPY: user-facing text for T-014 to T-021

One list of every new user-visible string, claim and number for the rest of M1. The owner
approves it once; after that, text from this file needs no further approval (AGENTS.md,
speed rules). Text that is not here, or that changes meaning, still needs the owner's yes.

- `{…}` is filled in by the app. Band ranges use the app's existing labels ("750 to 799"). Rupee amounts use Indian format (₹4,20,000, ₹4.2 lakh).
- **Kind:** copy (plain UI text), claim (a statement about credit, lenders or bureaus),
  number (a fixed value shown or used), honesty (demo or privacy text).
- **Source** for claims and numbers. "PRD" means docs/PRD.md; "SPEC" means docs/SPEC.md.
- Items marked **[VERIFY]** are shown only after T-021 checks them; until then the app
  leaves them out (PRD section 2 rule).

Status: approved by the owner on 2026-12-19, with CR-006 (Farhan 728) and "Example Finance (mock)".

## T-014 Due dates (`/plan`)

| ID | Text | Kind | Source |
|---|---|---|---|
| C-101 | Due dates | copy | PRD F4 |
| C-102 | {Card A} · due {12 Jan} | copy | PRD F4 |
| C-103 | Home loan EMI · {lender} · due {5 Jan} | copy | PRD F4 |
| C-104 | {n} days left / 1 day left / Due today | copy | PRD F4 ("days left") |
| C-105 | Add to calendar | copy | PRD F4 |
| C-106 | Downloads a reminder file (.ics) for your calendar. It stays on your device; ScoreUp sends no reminders. | honesty | PRD section 6 (no email, SMS or push) |
| C-107 | Mock due dates. | honesty | PRD F8 |
| C-108 | Calendar event title: "Pay {Card A} (ScoreUp reminder)" | copy | PRD F4 |
| C-109 | Calendar event note: "Mock due date from the ScoreUp demo. Paying by this date keeps your streak going." | copy | PRD F4 |
| N-101 | Event: all-day on the due date, with a reminder at 09:00 the day before (the device's time) | number | agent choice, follows PRD F4; owner approved 2026-12-19 |
| N-102 | Mock EMI due day: P1 7th, P2 5th, P3 10th of each month (new field on the mock loan) | number | mock data, like the card due days |
| N-103 | "Next due date": the next date with that day of the month, counted from today in IST; a due day past the month's last day moves to the last day | number | agent choice |

## T-015 Streak, next update, simulation, Sure alert (`/plan`)

| ID | Text | Kind | Source |
|---|---|---|---|
| C-201 | {7} months (1 month) | copy | mockup |
| C-202 | on-time payments in a row | copy | mockup |
| C-203 | {7} of {12} months to the next milestone | copy | PRD F4, STREAK_MILESTONES 3, 6, 12, 24 (D-032) |
| C-204 | Past {24} months. Keep going. | copy | agent, after the last milestone |
| C-205 | Your streak restarted after a late payment {3} months ago. Every on-time month from now counts. | copy | PRD F4 (neutral, no shaming); P1 history |
| C-206 | Mark “Pay this month's dues on time” as done to add this month. | copy | PRD F4 |
| C-207 | This month is marked as paid on time. | copy | PRD F4 |
| C-208 | Next score update | copy | mockup |
| C-209 | ~{2 Jan} · estimate | copy | mockup |
| C-210 | Lenders report to the credit bureaus every fortnight, so a change can show about two weeks later. | claim | RBI circular RBI/2024-25/60, verified by the owner 2026-12-18 (PRD section 2) |
| N-201 | Next update = today in IST + 14 days | number | REPORTING_INTERVAL_DAYS, SPEC section 7 |
| C-211 | Simulate next update | copy | PRD F4 |
| C-212 | Moves this demo one reporting cycle forward and adds the points for actions marked done. Illustrative, not a bureau model. | honesty | PRD F4, PRD A3 |
| C-213 | Simulated score: {752} (▲ {17}) | copy | mockup ("▲ 17", "Simulated") |
| C-214 | Simulation | honesty | PRD F4, F8 |
| C-215 | Cards at or under 30%: +12 · Card use reduced: +5 · Paid on time: +5 | number | SIMULATION_POINTS, SPEC section 7 |
| C-224 | Wrong loan removed: +{25} | number | SIMULATION_POINTS.disputeResolved (T-017); owner approved 2026-12-19 |
| C-225 | Screen reader only: "Streak and next update", "Simulate the next score update", "Streak, {n} of {m} months" | copy | agent, accessibility labels; owner approved 2026-12-19 |
| C-226 | 1 month (singular of C-201) | copy | owner approved 2026-12-19 |
| C-216 | No actions marked done this cycle, so the simulated score did not change. | copy | D-032 |
| C-217 | New band: {750–799} | copy | PRD section 7 (motion) |
| C-218 | Sure will tell you when you cross {750} | copy | PRD F4 |
| C-219 | You are {15} points from the {750–799} band. Sure can let you know when you get there, so you can ask for a better rate. | copy | PRD F4 (within 30 points) |
| C-220 | Turn on the Sure alert | copy | PRD F4 |
| C-221 | Demo: nothing is sent to Sure. | honesty | PRD F8, CR-005 |
| C-222 | Alert on. In the real app, Sure would tell you when you cross {750}. Demo: nothing was sent to Sure. | honesty | PRD F4, F8 |
| C-223 | Your Sure alert fired: you crossed into {750–799}. | copy | PRD F4 (nudge says the alert fired) |
| N-202 | Alert card shows when the score is within 30 points below the next band | number | PRD F4 |
| N-203 | After a simulation with the pay-down done, each card's spend becomes min(spend, 30% target) | number | D-044 |

## T-016 Report check, steps 1 and 2 (`/report`, `/report/issue`)

| ID | Text | Kind | Source |
|---|---|---|---|
| C-301 | Check my report | copy | PRD F5 |
| C-302 | Step {1} of 3 | copy | existing StepShell |
| C-303 | Your mock credit report | copy | PRD F5 |
| C-304 | Mock report items. ScoreUp never pulls a real report and does not file anything with a bureau. | honesty | PRD F5, section 6 |
| C-305 | Loans · Cards · Enquiries | copy | PRD F5 |
| C-306 | Open / Closed / Paid on time | copy | PRD F5 |
| C-307 | Looks wrong: you have no loan with this lender in your records. | copy | PRD F5 (reason for a suspicious item), P3 mock data |
| C-308 | Looks wrong: you closed this card in {Mar 2025}, but it shows as open. | copy | PRD F5, P3 mock data |
| C-309 | Not mine / Wrong status | copy | PRD F5 |
| C-310 | Errors like these can lower a score until the bureau corrects them. | claim | Sure blog "hidden-loans-in-your-name" (body read 2026-12-19: errors can hurt like fraud, score damage can linger); kept by the owner in T-021 |
| C-311 | No issues found in this mock report. | copy | PRD F5 |
| C-312 | Back to your plan | copy | PRD F5 |
| C-313 | What is wrong with {Personal loan, Example Finance (mock)}? | copy | PRD F5 |
| C-314 | It is not mine / The status is wrong (for example, closed shown as open) / The amount is wrong / It appears twice | copy | DISPUTE_ISSUES (D-036) |
| C-315 | What bureaus often ask for | copy | PRD F5 ("what proof is usually needed") |
| C-316 | Not mine: a short note that you never took it, and ID proof. If it looks like fraud, a police complaint. | claim | CIBIL dispute help pages: not verified in T-021 (pages refused automated reads), so not shown; the fallback below shows |
| C-317 | Wrong status: the closure letter or no-dues certificate from the lender. | claim | CIBIL dispute help pages: not verified in T-021 (pages refused automated reads), so not shown; the fallback below shows |
| C-318 | Wrong amount: your latest statement from the lender. | claim | CIBIL dispute help pages: not verified in T-021 (pages refused automated reads), so not shown; the fallback below shows |
| C-319 | Appears twice: the account numbers of both entries, as shown on the report. | claim | CIBIL dispute help pages: not verified in T-021 (pages refused automated reads), so not shown; the fallback below shows |
| C-320 | Confirm issue | copy | PRD F5 |
| C-321 | That item is not flagged in this mock report. | copy | fallback for an unknown item or issue (steps 2 and 3); owner approved 2026-12-19 |
| C-322 | Back to the report | copy | link with C-321; owner approved 2026-12-19 |
| N-301 | P3 mock report: home loan, Demo Bank (mock), ₹38,00,000, open, paid on time; personal loan, Example Finance (mock), ₹2,00,000, open (suspicious, not his); Card A, Demo Bank (mock), open; Old Card, Sample Bank (mock), closed Mar 2025 but shown open (suspicious); enquiry: Demo Bank (mock), home loan, Jan 2026 | number | PRD section 4 (P3 situation), mock data |
| N-302 | P1 and P2 mock reports: their loan and cards from the persona data, all correct, one enquiry each | number | mock data |

If T-021 cannot verify C-310 and C-316 to C-319, the app shows "Ask the bureau what proof it needs." instead (PRD section 2 rule).

## T-017 Report check, step 3 (`/report/help`)

| ID | Text | Kind | Source |
|---|---|---|---|
| C-401 | Summary | copy | PRD F5 |
| C-402 | {Personal loan, Example Finance (mock)}: {It is not mine} | copy | PRD F5 |
| C-403 | Estimated score after the fix: {753} | copy | PRD F5 (P3: 728 + 25 = 753) |
| C-404 | Estimate | honesty | PRD F8 |
| N-401 | +25 points for a removed wrong loan, one time | number | SIMULATION_POINTS.disputeResolved, SPEC section 7 |
| C-405 | That moves you to the {750–799} band: about {₹X} less interest over the loan (estimate). | copy | PRD F5 (rupee effect via F2); P3 728 + 25 = 753 crosses 750 (CR-006) |
| C-406 | Still in the {700–749} band, so no rate change from this alone. {23} more points reach {750–799}, worth about {₹X} over the loan (estimate). | copy | PRD F5, F2; fallback when a fix does not cross a band (not P3 after CR-006) |
| C-407 | How we calculated this | copy | existing link text (F8) |
| C-408 | Let Sure's team raise and follow up this dispute | copy | PRD F5 |
| C-409 | Demo: nothing is sent to Sure. | honesty | PRD F8 |
| C-410 | Noted. In the real app, Sure's team would raise this with the bureau and follow it up with you. Demo: nothing was sent to Sure. | honesty | PRD F5, F8 |
| C-411 | Raised → Under review → Resolved | copy | PRD F5 |
| C-414 | Once it is fixed, let Sure review your rate | copy | CR-006 (dispute flow ends on the Sure review path), existing F3 button text |
| C-412 | Mock status for the demo. | honesty | PRD F5, F8 |
| C-413 | RBI rules: a credit report complaint should be resolved within 30 days of filing, or you get ₹100 for each day of delay. (link: RBI circular) | claim | RBI/2023-24/72, 26 Oct 2023, verified 2026-12-19; new text approved by the owner in T-021 |

## T-018 Case study (`/case-study`)

| ID | Text | Kind | Source |
|---|---|---|---|
| C-501 | Case study | copy | PRD F9 |
| C-502 | On this page | copy | PRD F9 (contents list) |
| C-503 | Problem / User / Key decisions / What we cut and why / Metrics / Next steps | copy | PRD F9 |
| C-504 | Problem: A home loan rate is the RBI repo rate plus a spread, and the credit score is one input to that spread. Borrowers rarely see what a few score points are worth in rupees, so they neither improve the score nor ask their lender for a better rate. ScoreUp shows that number and ends every flow in a Sure action. | claim | Sure blog "why-cibil-score-alone-doesnt-decide-your-home-loan-rate" (PRD section 2) |
| C-505 | User: Indian home loan borrowers, shown as three mock people: Rohit (680, cards about 70% used, one late payment), Ananya (735, close to the 750 band) and Farhan (728, an error on his report). | copy | PRD section 4, personas |
| C-506 | Key decisions: Eight decisions that shaped ScoreUp, each with its reason. (The featured decisions from docs/DECISIONS.md, decision and why.) | copy | owner 2026-12-20 (D-063, T-026) |
| C-517 | Full decision log on GitHub ({n} decisions), linking docs/DECISIONS.md on the release branch | copy | owner 2026-12-20 (D-063, T-026) |
| C-507 | What we cut and why: real bureau pulls, KYC, OTP and login (a demo needs none); sending anything to Sure, a bank or a bureau (every Sure action is a demo); do-it-yourself letters and bank email templates (each flow ends with Sure); a general expense tracker (only card spend matters for utilisation); native apps; payments. | copy | PRD section 6 |
| C-508 | Metrics: the key conversion is sure_review_requested, a user asking Sure to review their rate. | copy | PRD section 3 |
| C-509 | Activation · Review conversion · Action plan engagement · Dispute conversion · Drop-off per step | copy | PRD section 3 (definitions shown as written there) |
| C-510 | Live counts, last 30 days, anonymous events only. See the funnel | copy | PRD F9, F7 |
| C-511 | No events yet. | copy | F7 empty state |
| C-512 | Next steps: a PostHog adapter for experiments; an A/B test of the review nudge copy; a funnel summary across flows; one combined funnel request for all flows, to cut reads at higher traffic; Lighthouse mobile 90+; a lawyer's check of the DPDP Act before any real launch. | copy | PRD sections 7, 8, TASKS M2/M3 candidates; owner added the combined request 2026-12-19 |
| C-513 | Section labels (C-503) are the headings; C-504 to C-508 and C-512 are shown without their "Label:" prefix, first word capitalised | copy | owner approved 2026-12-19 (D-049) |
| C-514 | Metric value: {25} of {40} ({63}%); no percentage when the first step has 0 users | number | owner approved 2026-12-19 |
| C-515 | Key conversion label: Requested a Sure review (the /funnel step label, D-041) | copy | owner approved 2026-12-19 |
| C-516 | Streak length stays in each browser, so it is not counted here. | honesty | on the Action plan engagement metric (streak is not an event); owner 2026-12-19 |

## T-019 Metadata and share images

| ID | Page | Title | Description | Source |
|---|---|---|---|---|
| M-01 | `/` | ScoreUp · Demo for Sure | See what a better credit score is worth on your home loan, in rupees. A demo concept for Sure. | brand.ts (existing) |
| M-02 | `/dashboard` | Dashboard · ScoreUp | Your mock score and what it costs on your home loan, in rupees. | PRD F2 |
| M-03 | `/plan` | Plan · ScoreUp | Up to three steps to raise your score, with card use, due dates and a monthly streak. | PRD F4 |
| M-04 | `/report` | Check my report · ScoreUp | Find errors in a mock credit report and see what fixing them is worth. | PRD F5 |
| M-05 | `/review/details` | Sure review · ScoreUp | Check your loan details before a Sure rate review. Demo only. | PRD F3 |
| M-06 | `/funnel` | Funnel · ScoreUp | Live, anonymous funnel counts for the ScoreUp demo flows. | PRD F7 |
| M-07 | `/case-study` | Case study · ScoreUp | Why ScoreUp turns a credit score into home loan rupees, the decisions behind it, and its live funnel. | PRD F9 |
| M-08 | `/privacy` | Privacy · ScoreUp | What the ScoreUp demo stores in your browser and the anonymous events it records. | PRD section 8 |
| M-09 | `/report/issue` | What is wrong? · ScoreUp | Choose what is wrong with a flagged item in the mock credit report. | PRD F5, F10 (unique titles); owner approved 2026-12-19 |
| M-10 | `/report/help` | Sure dispute help · ScoreUp | See what fixing a report error is worth, and ask Sure's team to follow it up. Demo only. | PRD F5, F10; owner approved 2026-12-19 |
| M-11 | `/review/sent` | Request received · ScoreUp | What happens after you ask Sure to review your rate. Demo only. | PRD F3, F10; owner approved 2026-12-19 |
| M-12 | share image alt text | ScoreUp · Demo for Sure · not an official Sure product | – | brand.ts; owner approved 2026-12-19 |
| C-601 | OG image | "ScoreUp" (large), "Your credit score, in home loan rupees", "Demo for Sure · not an official Sure product"; dark background, lime accent, no Sure logo | PRD F10, brand.ts |

## T-020 Honesty pass

Uses existing text only: "Simulated", "Estimate", "How we calculated this",
"Demo: nothing is sent to Sure", "Demo: nothing was sent to Sure", brand.footer.
| ID | Text | Kind | Source |
|---|---|---|---|
| C-701 | Estimate | honesty | PRD F8 (label on every estimated value without one today) |
| C-702 | Mock data | honesty | brand.footer, PRD F8; used as a label on the plan steps (T-020) |

## T-021 Sources

It updates numbers in `src/config/assumptions.ts` and the PRD sources table (facts only)
and decides C-310, C-316 to C-319 and C-413. CR-008 (owner, 2026-12-19) adds the
repo + spread text below. Rates show with two decimals ("8.65%"). C-801 to C-810 approved by
the owner on 2026-12-19.

| Key | Text | Kind | Source |
|---|---|---|---|
| C-801 | Assumed spreads, shaped by Sure's blog example. Not bank data. | honesty | owner, CR-008 (sheet and home page) |
| C-802 | Illustrative: {8.65%} vs {8.15%} a year: the repo rate {6.00%} plus our assumed spreads for 700 to 749 ({2.65%}) and 750 to 799 ({2.15%}), {20} years left. | copy | CR-008, replaces the home line |
| C-803 | Repo rate (%) · RBI policy repo rate, 6.00% since 4 Dec 2026. Every rate here moves with it. | copy, number | RBI MPC resolution, 4 Dec 2026 (PRD section 2) |
| C-804 | Your spread (%) · Your rate minus the repo rate. Leave empty to use your score band's spread. | copy | CR-008 |
| C-805 | Spreads by score band · Spread for {750 to 799} (%) | copy | CR-008 |
| C-806 | Partner lender spread (%) · An assumed rate through a Sure partner lender, not a quote. Used when Sure helps you switch. | copy | owner, CR-008 |
| C-807 | Rate: {8.65%} | copy | CR-008 (under each spread) |
| C-808 | An assumed rate through a Sure partner lender, not a quote: your spread {2.65%} → partner {2.00%}. | copy | owner, CR-008 (switch card) |
| C-809 | Current rate cannot be below the repo rate ({6.00%}) · Current rate must be {16.00%} or less (repo + the 10% spread limit) · Enter the current rate with up to 2 decimals | copy | CR-008 (review step errors) |
| C-810 | Enter the spread for {800+} · The spread for {650 to 699} must be 10% or less · cannot be negative | copy | CR-008 (sheet errors; 10% is an assumed typo guard) |

## S-001 Review step 2 wording (`/review/sent`, owner 2026-12-20)

| ID | Text | Kind | Source |
|---|---|---|---|
| C-526 | Switch card heading: If your bank says no · Sure can help you switch (was "Bank said no?") | copy | owner 2026-12-20 (the old heading read as if the bank had already refused) |
| C-527 | Laptop summary after the request is sent: Sure is reviewing your rate (was "Sure could help you save"); the saving amount stays | copy | owner 2026-12-20 |
| C-528 | …lower EMI every month, if your bank lowers your rate (sent state; step 1 keeps "if your bank reviews your rate") | copy | agent, follows the owner's sent-state request; no promise (PRD F3) |
