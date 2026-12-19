# G3 preview checklist

Built from the acceptance criteria at step 10. Items are added as tasks find things that only
a real device can check (SPEC section 9: WebKit in CI is close to Safari but not the same).

## Preview walk-through (owner, phone and laptop)

Open the preview URL from the PR or the main branch deployment. Mock data only; nothing is sent
to Sure. Each line names the PRD criterion it checks.

### F1 Landing and persona picker
- [ ] `/`: the promise reads "Crossing 750 could save you ₹3.8 lakh in interest on a ₹50 lakh home
  loan." and the line under it states 8.65% vs 8.15%, the repo rate 6.00%, both spreads, 20 years
  and "Assumed spreads, shaped by Sure's blog example. Not bank data." There is no link in that line.
- [ ] Tap Ananya: the dashboard opens in one step. Reload: she is still picked.
- [ ] Every page shows the "Demo for Sure" chip and the footer line.

### F2 Score to rupees
- [ ] Ananya's dashboard: 735, band 700 to 749, now 8.65%, at 750+ 8.15%, ₹3,78,490 over the loan,
  ₹1,577 a month, "Illustrative" label.
- [ ] Tap the rupee number: the assumptions sheet opens. Change the repo rate to 6.5: every rate
  moves (now 9.15%, at 750+ 8.65%; the "Rate:" line under each spread changes) and the rupees update
  without a reload.
- [ ] Type 31 in "Years left": an orange error shows and the last result stays.

### F3 Let Sure review your rate
- [ ] On `/plan`, use "Simulate next update" until the score reaches 752. The dashboard shows the
  nudge: 8.65% → 8.15%, ₹3,78,490, ₹1,577 a month, "illustrative".
- [ ] "Let Sure review my rate" → step 1 shows the mock loan (8.65%), no phone, PAN, name or email
  fields → "Request review" → "Request received" and "Demo: nothing was sent to Sure."
- [ ] The switch card: ₹4,90,802, "possible saving at 8.00%", "An assumed rate through a Sure partner
  lender, not a quote: your spread 2.65% → partner 2.00%.", the fees note and the commission line.
  "Explore a switch with Sure" shows the demo confirmation.

### F4 Action plan
- [ ] `/plan` for Rohit: at most 3 actions with point estimates, the "Mock data" label, due dates
  with "Add to calendar", the streak summary.
- [ ] Turn on the Sure alert: the card says "Demo: nothing was sent to Sure."

### F5 Report check and dispute help
- [ ] Pick Farhan → "Check my report": 2 flagged items with reasons and the line "Errors like these
  can lower a score until the bureau corrects them."
- [ ] "Not mine" on the personal loan → confirm → step 3 shows "Estimated score after the fix: 753",
  about ₹1,99,866 less interest (estimate), the RBI 30-day line with its "RBI circular" link, and the
  Sure dispute button. Tap it: "Demo: nothing was sent to Sure."
- [ ] Rohit or Ananya: "No issues found in this mock report."

### F6 and F7 Events and funnel
- [ ] After the walk-through, `/funnel` shows your steps; "Only my session" narrows to them; the date
  range changes the counts.

### F8 Honesty
- [ ] No screen promises a rate cut; every Sure action says nothing is sent; rupee numbers link to
  their assumptions or say "Mock".

### F9 Case study
- [ ] `/case-study` on the phone: six sections in order, metrics led by `sure_review_requested`,
  the decisions list (now with D-053 and D-054), readable without zoom.

### Layout
- [ ] Phone (about 360 to 390 px wide) and laptop: no sideways scroll on any page.

## Known issues
- Band and partner spreads are our assumptions, not bank data (labelled in the app).
- C-316 to C-319 (proof needed per issue) could not be checked against CIBIL's pages, so the app
  shows "Ask the bureau what proof it needs." instead.
- The Economic Times stories quoted on Sure's site could not be read; the app does not use them.
- Share previews can be checked only after release (previews need a Vercel login).
- Open for the owner: PRD section 6 asks whether India's DPDP Act 2023 needs more for fully
  anonymous usage events. This needs a legal view; the demo keeps the first-load notice.

## Real device (owner, iPhone Safari)

- [ ] /plan, "Add to calendar" on a due date (T-014): the .ics file downloads. Expected on iPhone
  Safari: it opens in Files (or a share sheet), not straight in Calendar; opening it from Files
  offers "Add to Calendar". The event is all-day on the due date, with a reminder at 09:00 the day
  before (the phone's time). Note what happens.

## Share preview (PRD F10)

- [ ] Previews sit behind Vercel Authentication, so share validators cannot fetch them. Check
  share previews on production after G4 (see below).

## After release (G4)

- [ ] On the production URL, `og:image` and `og:url` on `/` use the production domain (not a
  preview host). If release promotes a preview deployment, confirm it was rebuilt for production.
- [ ] An Open Graph validator shows title, description, image and URL for `/`, `/case-study`
  and `/funnel`.
