# PRD: ScoreUp (Demo for Sure)

Credit score coach for home loan borrowers.

Version: 0.9 (G1 approved on v0.2; v0.3 to v0.9 apply CR-001, CR-004, CR-005, CR-006, CR-007, CR-008 and CR-009, each approved with `APPROVED CHANGE`)
Date: 2026-12-18
Owner: the project owner (interview candidate)
Final approver: the owner

## 1. Problem

Sure's assignment: "Create a solution that helps users improve their credit score."

Indian home loan borrowers rarely connect their credit score to money. A higher score is
abstract; "₹4.2 lakh less interest" is not. Borrowers also do not know that after their
score improves they can get their loan repriced. Sure's featured stories describe exactly
this path (score improved → asked the bank → rate cut), but most borrowers never take it.

Sure earns when users act through Sure. So this product makes the path short, visible,
and ends every main flow in a Sure action:
score → which rate band you are in → rupees you could save → the 2 or 3 actions that move
your score → "Let Sure review your rate" when you cross into a better band, and
"Sure can help you switch" if the bank says no.

## 2. Context and sources

| Fact | Source | Checked |
|---|---|---|
| Sure's positioning: "Never Pay More" on home loans, borrower-side, "no sales pitch" | https://www.sure.financial/ | 2026-12-18 |
| Sure discloses: it earns commissions from lending partners, and says that never affects its recommendations | https://www.sure.financial/ | 2026-12-18 |
| Featured story: borrower with diligent repayments, 8.45% → 7.5%, ~₹6 lakh saved | Quoted on https://www.sure.financial/ , linking to https://economictimes.indiatimes.com/wealth/borrow/home-loan-getting-costlier-how-a-higher-credit-score-can-save-you-lakhs-even-when-interest-rates-rise/articleshow/134997480.cms | Sure's quote checked 2026-12-18. ET article itself not readable (2026-12-18 and 2026-12-19); not used in the app, so left out |
| Featured story: "emailed my bank, highlighted the improvement in my credit score", ~₹14 lakh saved | Same as above | Same as above. Not readable on 2026-12-19 (the article did not load); not used in the app, so left out |
| Rate = RBI repo rate (5.25%) + spread; score is one input to the spread; above ~750 more score changes the rate little; same 790 score can be 0.75% apart (₹50L, 20 yrs: ₹2,295/month, ~₹5.5L total) | https://www.sure.financial/blog/why-cibil-score-alone-doesnt-decide-your-home-loan-rate (published 11 Jun 2026, updated 12 Jun 2026) | 2026-12-18 |
| Credit report errors and unknown loans hurt the score; how to fix | https://www.sure.financial/blog/hidden-loans-in-your-name (published 20 Feb 2026) | Body read 2026-12-19: says errors can hurt like fraud and that score damage can linger; it does not say "until corrected" in those words |
| Lenders look at existing loans, FOIR and the credit report | https://www.sure.financial/blog/loans-credit-report-home-loan-eligibility | Title and link checked 2026-12-18; body not read yet |
| Visual style: dark background `#100F0F`, lime accent `#E1FF8F`, navy `#1D283A`, green `#01875F`, orange `#FF9500`, light grey `#D8D8D8`; Montserrat (headings at weight 900), JetBrains Mono for numbers | Computed styles read from https://www.sure.financial/ in the browser | 2026-12-18. Exact brand tokens are not published, so these are measured, not official |
| JD: build end to end, own adoption, read funnels, run experiments, think about 10x scale; PostHog listed | https://www.sure.financial/careers/product-engineer-intern | 2026-12-18 (page says the role is no longer accepting applications) |
| Lenders report credit information to bureaus every fortnight | RBI circular RBI/2024-25/60, 8 Aug 2024: https://rbi.org.in/Scripts/NotificationUser.aspx?Id=12718 | Verified by the owner, 2026-12-18 |
| Keeping card utilisation below ~30% | Common guidance on bank pages. Shown in the app as "common guidance", never as a rule | Verified by the owner, 2026-12-18 |
| A credit information complaint must be resolved within 30 calendar days of first filing, or the complainant gets ₹100 per calendar day of delay (shared between the lender and the bureau); in force six months after the circular | RBI/2023-24/72, 26 Oct 2023: https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=12554&Mode=0 | Verified 2026-12-19 (circular text read) |
| RBI policy repo rate is 6.00%, raised by 50 bps on 4 Dec 2026 (the blog's 5.25% is older) | https://www.rbi.org.in/ and the MPC resolution https://www.rbi.org.in/scripts/BS_PressReleaseDisplay.aspx?prid=64116 | Verified 2026-12-19 |
| Default spreads for each score band (F2) and the Sure partner lender spread (F3) | Our assumptions, shaped by the Sure blog example above; not bank data (CR-008) | Labelled as assumptions in the app; bank rate pages could not be read on 2026-12-19 (SBI and Bank of Baroda pages redirect to 404) |
| Typical balance transfer fees (processing, legal) | Lender fee pages | Not verified 2026-12-19; the app shows no fee number, only "before switching fees" |
| Neon has no Mumbai region; closest is Singapore (`aws-ap-southeast-1`). Vercel has `sin1` (Singapore) and `bom1` (Mumbai) | https://neon.com/docs/introduction/regions , https://vercel.com/docs/regions | 2026-12-18 |

Every [VERIFY] item must be checked before gate G3 (preview). Until then, the app does
not show it as fact. If an item cannot be checked, the app shows it as "typical" with no
number, or leaves it out.

## 3. Success measure

For the interview:
- The interviewer can open a public URL on phone or laptop, finish each flow in 2 or 3
  steps, and then see their own clicks in the `/funnel` page.
- Each main flow ends in a Sure action, with a clear rupee number shown before it.

Key conversion: **`sure_review_requested`** (the user asks Sure to review their rate).

Secondary conversions:
- `sure_switch_requested`: the user asks Sure about a balance transfer.
- `sure_dispute_help_requested`: the user asks Sure's team to raise a report dispute.
- `sure_alert_enabled`: the user asks Sure to tell them when they cross the next band.

Product metrics the app tracks (from real events):
- Activation: % of visitors who pick a persona and see their rupee number.
- Review conversion: % of users shown the reprice nudge who reach `sure_review_requested`.
- Action plan engagement: % who complete at least 1 action; streak length.
- Dispute conversion: % who start the error check and reach `sure_dispute_help_requested`.
- Drop-off per step for every flow.

## 4. Users

**Primary:** an existing home loan borrower in India. Score about 650 to 760. Salaried,
25 to 45, on a floating EBLR loan. Wants to pay less interest. Uses a phone more than a
laptop.

**Secondary (viewer):** the Sure interviewer, who explores the app and the funnel page.

Roles: no login. Every visitor is anonymous and the same type of user.

### Mock personas (no real data)

| ID | Name (fictional) | Score | Situation | Main flow it shows |
|---|---|---|---|---|
| P1 | Rohit | 680 | High card utilisation (~70%), one late payment | Action plan, big rupee gap |
| P2 | Ananya | 735 | Close to the 750 band, utilisation ~40% | Sure review after a small gain |
| P3 | Farhan | 728 | Report has an error (a loan that is not his, a closed card shown open) | Error check and Sure dispute help |

## 5. Features

Milestones:
- **M1:** all features below working end to end, deployed on Vercel with a public URL.
  Inside M1, F2 (score to rupees) and F3 (Sure review) are built first. M1 includes the
  basic motion in section 7. F9 is a simple page in M1.
- **M2:** design polish, more animation, responsiveness on every screen, accessibility,
  F9 polish.
- **M3:** extra features from the step 4 challenge, only after the owner approves each one.

Every flow must take 2 or 3 steps from its entry point to its result. Every main flow
ends in a Sure action. There is no do-it-yourself path (no bank email template, no
download-only dispute ending).

Demo rule for all Sure actions: nothing is sent to Sure. The only data that leaves the
browser is the anonymous usage events of F6. Step 1 of a Sure action says "Demo: nothing is
sent to Sure"; each Sure action confirmation says "Demo: nothing was sent to Sure". No phone
number, PAN, name or email is asked for.

### F1. Landing and persona picker

- Given a first-time visitor, when the home page loads, then they see a one-line promise
  in rupees, the "Demo for Sure" chip, and three persona cards.
- Given the visitor taps a persona, when the dashboard loads, then it shows that persona's
  score, rate band, and rupee gap within 1 step.
- Given a returning visitor in the same browser, when they open the app, then their last
  persona and progress are restored from localStorage.
- Given any page, when it renders, then the chip "Demo for Sure" is visible without
  scrolling on the first screen, and the footer says
  "Demo for Sure · not an official Sure product".

### F2. Score to rupees calculator

- Given a persona, when the calculator opens, then it shows: current score, current band,
  current rate, the rate at the next band, and interest saved in rupees over the
  remaining tenure, plus the monthly EMI difference.
- Given the calculator, when the user opens "Assumptions", then they can see and edit:
  outstanding loan amount, remaining tenure, repo rate, the borrower's own spread, the
  spread for each score band, and the Sure partner lender spread used in F3. Every rate
  is the repo rate plus a spread (CR-008), and the sheet shows the rate each spread gives.
- Given the user edits the repo rate, when the value is valid, then every rate moves
  with it: each band rate, the partner lender rate and the borrower's own rate.
- Given the user changes any assumption, when the value is valid, then all rupee numbers
  update within 100 ms without a page reload.
- Given an invalid value (empty, negative, repo rate above 20%, spread above 10%, tenure above 30 years), when
  entered, then the field shows an error and the old result stays.
- Given the default assumptions, when shown, then the spreads are labelled "Assumed
  spreads, shaped by Sure's blog example. Not bank data." and a link to the Sure CIBIL blog
  explains that score is only one part of the spread.
- Given known inputs (₹50,00,000, 20 years, 7.90% vs 7.15%), when calculated, then the EMI
  and total-interest numbers match the standard EMI formula to the rupee (unit test:
  EMI ₹41,511 and ₹39,216, as in the Sure blog example).
- Golden numbers at the defaults (₹50,00,000, 20 years, repo 6.00%): 700 to 749 at 8.65%
  vs 750 to 799 at 8.15% gives EMI ₹43,867.01 vs ₹42,289.97, ₹1,577 a month and
  ₹3,78,490 over the loan; the partner lender rate 8.00% (EMI ₹41,822.00) gives ₹4,90,802
  before switching fees.

Default assumptions (all editable). Rate = repo rate + spread (CR-008):

| Setting | Spread | Rate at repo 6.00% |
|---|---|---|
| Outstanding loan | | ₹50,00,000 |
| Remaining tenure | | 20 years |
| Repo rate (RBI, 4 Dec 2026, checked) | | 6.00% |
| Band 800+ | 1.90% | 7.90% |
| Band 750 to 799 | 2.15% | 8.15% |
| Band 700 to 749 | 2.65% | 8.65% |
| Band 650 to 699 | 3.35% | 9.35% |
| Band below 650 | 4.25% | 10.25% |
| Sure partner lender (switch) | 2.00% | 8.00% |

The spreads are assumptions, shaped by the blog's 7.15% / 7.90% example when the repo rate
was 5.25%; they are not bank data. The repo rate is a checked fact. Persona loans: Rohit
9.35% (spread 3.35%), Ananya and Farhan 8.65% (spread 2.65%).

### F3. Let Sure review your rate

Entry: the reprice nudge on the dashboard. Then 2 steps.

- Given a persona whose simulated score crosses into a better band, when the dashboard
  loads, then a nudge shows the new band, the possible rate, and the rupees Sure could
  help save (interest over the remaining tenure and the monthly EMI difference).
- Given the nudge, when the user taps "Let Sure review my rate", then step 1 shows the
  persona's mock loan details (lender, outstanding, rate, tenure left, score) to confirm
  or edit. No phone, PAN, name or email fields exist.
- Given step 1, when the user taps "Request review", then step 2 shows "Request received.
  In the real app, Sure's team would contact you." and "Demo: nothing was sent to Sure".
  The event `sure_review_requested` is stored.
- Given step 2, when shown, then a card "Bank said no? Sure can help you switch" shows
  the possible saving at the Sure partner lender rate, labelled "illustrative" and "before
  switching fees", shown as "an assumed rate through a Sure partner lender, not a quote"
  with the spread difference next to it (for example "your spread 2.65% → partner
  2.00%"), a one-line note that switching has fees, and the line "Sure earns commissions
  from lending partners, but that does not change its recommendations."
- Given the switch card, when the user taps "Explore a switch with Sure", then
  `sure_switch_requested` is stored and the same demo confirmation shows.
- Given a persona not near a better band, when the dashboard loads, then no nudge shows,
  and the user sees how many points are left to the next band.
- Given any F3 screen, when shown, then nothing promises a rate cut: copy says "review",
  "could", "possible".
- Funnel steps: `reprice_nudge_shown` → `sure_review_started` →
  `loan_details_confirmed` → `sure_review_requested`.

### F4. Action plan: utilisation, due dates, streak

- Given a persona, when the action plan opens, then it shows at most 3 actions, ranked by
  estimated score impact, each with a one-line reason.
- Utilisation meter: given the persona's cards, when shown, then each card shows limit,
  current spend, utilisation %, and the amount to pay to reach the target %. The default
  target is 30%, labelled "common guidance", not a rule. The user can add or edit a card
  spend entry (credit card spends only, no general expense tracking).
- Due dates: given the persona's cards and loans, when shown, then each shows the next due
  date and days left. The user can download a calendar reminder (.ics) for each due date.
- Streak (monthly): the streak counts consecutive months with all payments on time, not
  days. Given a persona's payment history, when the plan opens, then it shows the current
  on-time streak in months and a progress bar towards the next milestone (for example
  6 or 12 months).
- Given the user marks this month's payments as paid on time, when saved, then the streak
  goes up by one month, and the state persists in localStorage. It can go up at most once
  per simulated month.
- Given a month with a missed payment in the persona's history, when shown, then the
  streak restarts from that month and the message is neutral, with no shaming.
- Next score update: given the plan, when shown, then it shows the expected next bureau
  update date as an estimate (lenders report every fortnight, per RBI circular
  RBI/2024-25/60), labelled as an estimate.
- Simulate next update: given the plan, when the user taps "Simulate next update", then
  the app moves the persona one reporting cycle forward, and the simulated score changes
  by a stated, illustrative amount based on the actions marked done. The new score, the
  change, and the label "simulation" are shown. If the new score crosses a band, the F3
  nudge appears.
- Sure handoff: given the user's score is within 30 points of the next band, when the plan
  shows, then a card offers "Sure will tell you when you cross <next band>". Tapping it
  stores `sure_alert_enabled` and shows a demo confirmation. When "Simulate next update"
  crosses the band, the F3 nudge appears and says the alert fired.
- No dark patterns: no fake urgency, no countdowns that reset, no guilt copy, no streak
  loss shaming.

### F5. Credit report error check and Sure dispute help

- Given persona P3, when the user opens "Check my report", then step 1 lists the mock
  report items (loans, cards, enquiries) with any suspicious item highlighted and a reason.
- Given step 1, when the user marks an item as "Not mine" or "Wrong status", then step 2
  asks for the issue type and shows what proof is usually needed.
- Given step 2, when the user confirms, then step 3 shows a summary of the issue, the
  estimated score after the fix and its rupee effect (via F2, labelled as an estimate),
  and the button "Let Sure's team raise and follow up this dispute". Tapping it stores
  `sure_dispute_help_requested`, shows "Demo: nothing was sent to Sure", and a mock status tracker
  (Raised → Under review → Resolved).
- Given P1 or P2 (no errors), when they run the check, then they see "No issues found in
  this mock report" and a link back to the action plan.
- The app does not file anything with a real bureau.

### F6. Event tracking backend

- Given any tracked action, when it happens, then the client sends an event to a Next.js
  API route with: event name, anonymous user id, session id, persona id, flow, step,
  timestamp, and safe properties (numbers and enums only, no free text).
- Given an event, when the API receives it, then it validates the schema, rejects unknown
  event names with HTTP 400 and oversized payloads with HTTP 413, and stores valid events in Postgres.
- Rate limit: a per anonymous id limit and a global daily cap. Given either is passed,
  when an event arrives, then the API returns HTTP 429 and stores nothing extra.
  A Vercel firewall rule is added only if the free plan supports it at no cost.
- Given the database is down, when an event is sent, then the app keeps working and the
  failure is not shown to the user.
- Event names follow PostHog style: `persona_selected`, `calculator_viewed`,
  `assumption_changed`, `reprice_nudge_shown`, `sure_review_started`,
  `loan_details_confirmed`, `sure_review_requested`, `sure_switch_requested`,
  `action_completed`, `sure_alert_enabled`, `dispute_started`,
  `sure_dispute_help_requested`, and so on. The full list goes in the SPEC.

### F7. Funnel page

- Given `/funnel`, when it loads, then it reads real stored events and shows each flow as
  steps with counts and drop-off % between steps. The F3 flow, ending in
  `sure_review_requested`, is shown first as the key conversion.
- Order rule: a user counts at step N only if they did step N-1 earlier in the same flow.
  Unit test: a user who skips a step is counted up to the step before the gap only.
- Given the toggle "Only my session", when on, then the funnel shows only events from the
  current browser's anonymous id, so the interviewer sees their own clicks.
- Given a date range filter, when changed, then the counts update.
- Given no events, when the page loads, then it shows an empty state, not an error.
- Sample data toggle: off by default. When on, the page shows a clearly labelled
  "Sample data" banner and sample counts only. Sample events are never mixed into real
  counts and never stored in the real events table.
- The page is public, with no passcode. It shows counts only. It never shows raw ids or
  individual timelines. The F6 rate limit stays on to protect the counts from spam.

### F8. Honesty and trust

- Every rupee number links to the assumptions that produced it, unless all of its
  assumptions are written in the same line (CR-007).
- Every simulated or estimated value is labelled as simulated or estimated.
- The "Demo for Sure" chip is on every page; the footer says
  "Demo for Sure · not an official Sure product".
- Every Sure action screen says "Demo: nothing is sent to Sure" (before the action) or
  "Demo: nothing was sent to Sure" (after it). No screen claims that nothing at all is sent,
  because anonymous usage events are (F6).
- No real bureau data, PAN, phone number or name is asked for anywhere.

### F9. Case study page (`/case-study`)

For the interview. A readable page, linked from the footer and from `/funnel`. Simple in
M1, polished in M2.

- Given `/case-study`, when it loads, then it shows these sections in order: Problem,
  User, Key decisions (each with its reason), What we cut and why, Metrics, Next steps.
- Given the Metrics section, when it loads, then it leads with `sure_review_requested` as
  the key conversion, shows the metric definitions from section 3 and live counts read
  from the same stored events as `/funnel` (aggregate only), with a link to `/funnel`.
- Given the Key decisions section, when shown, then each decision matches an entry in
  `docs/DECISIONS.md` (content kept in one source file in the repo, not typed twice).
- Given a phone or a laptop, when the page is read, then it is readable without zoom and
  each section can be reached from an on-page contents list.
- The page carries the same "Demo for Sure" chip and footer as every other page.

### F10. Share preview

- Given any public page, when its HTML is fetched, then it has a unique `<title>` and
  meta description.
- Given the home page, `/case-study` and `/funnel`, when shared on WhatsApp, LinkedIn,
  Slack or X, then the preview shows the Open Graph title, description and a
  1200 x 630 image with "ScoreUp" and "Demo for Sure · not an official Sure product".
- Given the OG image, when generated, then it does not use Sure's logo.
- Given the deployed URL, when checked with an Open Graph validator, then title,
  description, image and URL tags are all present and valid.

## 6. Out of scope

- Real credit bureau pulls, KYC, OTP, login, accounts.
- Sending any request to Sure, a bank or a bureau. All Sure actions are demos.
- Do-it-yourself paths: bank email templates, download-only dispute letters.
- A general expense tracker (only credit card spends for utilisation).
- Secured credit card against FD as a full flow (at most a tip card for low scores).
- Sending email, SMS or push notifications from the app.
- Native mobile apps.
- Payments of any kind.
- Using Sure's logo or the name "Sure" as the product name.

## 7. Quality needs

- Responsive from 360 px phones to 1440 px+ desktops. No horizontal scroll on any page.
- Motion in M1: the score counts up to its value in about 600 to 900 ms; when the score
  crosses into a new band, the band bar fills and a short highlight plays once with the
  label "New band: <range>"; steps in a flow use a short slide or fade (about 200 to
  300 ms). Given `prefers-reduced-motion: reduce`, the final state shows at once with no
  movement. M2 adds more polish.
- Accessibility: WCAG 2.2 AA. Keyboard use, visible focus, contrast checked on the dark
  theme, screen reader labels on meters and charts, respects reduced motion.
- Speed: Lighthouse mobile performance 90+ and LCP under 2.5 s on the deployed URL (M2).
- Browsers: latest Chrome, Safari (iOS), Firefox, Edge.
- Style matches Sure's site (colors, Montserrat, mono numbers, tone) without copying
  their logo or assets.
- Copy: short, plain English, rupee amounts in Indian format (₹4,20,000 and ₹4.2 lakh).

## 8. Data and privacy

- Stored in the browser (localStorage): chosen persona, assumption edits, actions done,
  streak, a random anonymous id.
- Stored on the server (Postgres): events only. Anonymous id, session id, event name,
  persona id, flow, step, timestamp, numeric or enum properties. No IP address, no
  user agent string beyond a device class (mobile / desktop), no free text.
- Sure action screens use only the persona's mock loan details. Nothing is sent to Sure;
  only the anonymous usage events above leave the browser. A session id for the tab is kept
  in sessionStorage.
- A short notice on first load says anonymous usage events are collected for the demo
  funnel, with a link to a privacy note. Known limit (CR-009): for this demo the notice
  stays as it is; before any real launch a lawyer confirms compliance with India's DPDP
  Act 2023.
- Events older than 90 days can be deleted (manual for now).
- Database credentials live only in Vercel environment variables. Never in the repo.

## 9. Integrations

| Integration | Use | Cost |
|---|---|---|
| Vercel | Hosting, preview and production deploys. Functions in `sin1` (Singapore) | Free tier |
| Neon Postgres | Event storage, `aws-ap-southeast-1` (Singapore) | Free tier |
| PostHog | Optional, later | Free tier, not in M1 |

No payments. No email or SMS provider.

## 10. Assumptions

- A1. The owner's audience is the Sure team; the main demo is on a phone and a laptop.
- A2. Band spreads and the partner lender spread are illustrative and editable; the app
  never claims they are a bank's real rates or a quote. Only the repo rate is a checked fact.
- A3. The score simulation (points per action) is illustrative, not a bureau model.
- A4. Free tiers of Vercel and Neon are enough for demo traffic.
- A5. `/funnel` is public and shows aggregate counts only.
- A6. The product is named "ScoreUp" and does not use Sure's logo. The label is
  "Demo for Sure". Name and label live in one config value so a rename is a small change.

## 11. Decided questions

- Q1. Name: "ScoreUp". Label: "Demo for Sure" (CR-001). The owner may change the name later.
- Q2. `/funnel` is public, counts only, with the rate limit kept.
- Q3. Neon, with Vercel functions and the database both in Singapore (region option A).
- Q4. Score updates come from a "Simulate next update" button (F4).
- Q5. All [VERIFY] items are checked before G3.
- Q6. `/funnel` has a "Sample data" toggle, off by default (CR-001).

## 12. Open questions

None.

## 13. Change log

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-18 | First draft |
| 0.2 | 2026-12-18 | Name set to ScoreUp. Q1, Q2, Q4, Q5 decided. Fortnightly reporting and 30% utilisation guidance verified by the owner. Repo rate, band rates and dispute rule stay [VERIFY] until G3. Streak changed to monthly on-time payments. "Simulate next update" added to F4. Added F9 case study page and F10 share preview |
| 0.3 | 2026-12-18 | CR-001 (`APPROVED CHANGE`): label "Demo for Sure" (footer and OG: "Demo for Sure · not an official Sure product"). Every main flow ends in a Sure action; DIY paths removed. F3 rewritten as "Let Sure review your rate" with a balance transfer option. Sure handoffs added to F4 (alert) and F5 (dispute help). Key conversion is `sure_review_requested`. Funnel order rule and "Sample data" toggle added to F7. Basic motion moved into M1. Region A (both Singapore) and Neon decided |
| 0.4 | 2026-12-19 | CR-004 (`APPROVED CHANGE`): F6 returns HTTP 413 (not 400) for an oversized body, matching SPEC section 5 and the code |
| 0.5 | 2026-12-19 | CR-005 (`APPROVED CHANGE`): taps now send anonymous usage events, so the demo copy says "Demo: nothing is sent to Sure" (step 1) and "Demo: nothing was sent to Sure" (confirmations); demo rule, F3, F5, F8 and section 8 updated |
| 0.6 | 2026-12-19 | CR-006 (`APPROVED CHANGE`): Farhan (P3) starts at 728, so the dispute fix (+25 = 753) crosses into 750–799 and F5 ends with a rupee effect and the Sure review path |
| 0.7 | 2026-12-19 | CR-007 (`APPROVED CHANGE`): F8, a rupee number needs no assumptions link when all its assumptions are written in the same line; the home page drops its "See and change the assumptions" link, so the first screen has no dead-end link |
| 0.8 | 2026-12-19 | CR-008 (`APPROVED CHANGE`): every rate is the repo rate (6.00%, checked) plus an assumed spread; spreads 800+ 1.90, 750-799 2.15, 700-749 2.65, 650-699 3.35, below 650 4.25, partner lender 2.00; persona rates up 0.75; editing the repo rate moves every rate; switch shown as an assumed Sure partner lender rate with the spread difference; golden numbers recomputed |
| 0.9 | 2026-12-19 | CR-009 (`APPROVED CHANGE`): the DPDP Act note in section 6 becomes a known limit, not [VERIFY]: the first-load notice stays; a lawyer confirms compliance before any real launch |
