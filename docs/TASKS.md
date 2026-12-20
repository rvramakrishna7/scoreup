# Tasks

Each task is one small pull request into `main`. Tick a task only when its PR is merged
with green CI and a clean review. Progress = 25 + 55 × (ticked / total), rounded.

Format: `- [ ] T-000 (feature) Title | Files: ... | Proof: test name`

## Owner setup (full steps in docs/SPEC.md section 14)

- [ ] O-1 to O-7: public GitHub repo, push `main`, `release` branch, GitHub CLI login, repo settings, rulesets, Vercel connected | Needed before T-001 starts
- [ ] O-8: required status check `ci` on both rulesets | Needed before T-001 merges
- [x] O-9: Neon project and Vercel env vars | Needed before T-012 starts
- [ ] O-10: real iPhone Safari check | Needed at G3

Owner setup items are not tasks and do not count in the percentage.

## M1: all flows working, deployed (F2 and F3 first)

- [x] T-001 (guardrails) Scaffold Next.js 16.5.3 + TypeScript + Tailwind 4 (in a temp folder, merged in without replacing AGENTS.md or CLAUDE.md); `.gitattributes` (LF line endings); Node 24 in `engines`; scripts lint, typecheck, test, build, e2e; Vitest + Playwright setup with projects `chromium` and `webkit`; CI workflow with one job `ci` (installs Chromium and WebKit); `.env.example`; security headers; `vercel.json` region `sin1`; brand config; layout test (360/375/1440, mobile emulation, both engines) and reduced-motion test harness (Chromium) over `e2e/routes.ts`, ported from the mockup check script | Files: package.json, .gitattributes, next.config.ts, vercel.json, .github/workflows/ci.yml, .env.example, src/config/brand.ts, src/app/layout.tsx, src/app/page.tsx, e2e/routes.ts, e2e/layout.spec.ts, e2e/reduced-motion.spec.ts, e2e/headers.spec.ts, vitest.config.ts, playwright.config.ts | Proof: CI job `ci` green; e2e/layout.spec.ts passes on `/` at 360, 375, 1440 in Chromium and WebKit; e2e/headers.spec.ts; Vercel preview URL builds for the PR
- [x] T-002 (F2) Finance math: EMI, savings, bands, assumptions defaults and validation | Files: src/lib/finance/*, src/lib/score/bands.ts, src/config/assumptions.ts | Proof: emi.test.ts (₹41,511, ₹39,216, ₹1,537, ₹3,68,852, ₹4,78,215), bands.test.ts, assumptions.test.ts
- [x] T-003 (F1, F8) App shell and landing: header with "Demo for Sure" chip, footer, bottom tab bar / top nav, persona picker, personas data, versioned Zustand store, first-load notice, `/privacy` | Files: src/components/{DemoChip,Footer,Nav}.tsx, src/app/page.tsx, src/app/privacy/page.tsx, src/lib/personas/*, src/lib/store/* | Proof: store.test.ts (bad data resets), e2e/landing.spec.ts, layout.spec.ts for `/` and `/privacy`
- [x] T-004 (F2) Dashboard: score card with count-up and band bar, rupee gap, assumptions sheet with live update and errors | Files: src/app/dashboard/page.tsx, src/components/{DashboardView,ScoreCard,BandBar,AssumptionsSheet}.tsx, src/lib/finance/gap.ts, src/lib/store/*, e2e/seed.ts | Proof: e2e/dashboard.spec.ts, reduced-motion.spec.ts for `/dashboard`, layout.spec.ts
- [x] T-005 (F3, F4, F5) Score simulation and streak logic | Files: src/lib/score/{simulate,streak}.ts, src/config/assumptions.ts | Proof: simulate.test.ts (each action, cap, band cross, Ananya 735 → 752), streak.test.ts
- [x] T-006 (F3) Let Sure review: nudge with band-cross moment, `/review/details`, `/review/sent`, switch card, step transitions | Files: src/components/{Nudge,StepShell,NeedPersona}.tsx, src/app/review/**, src/lib/finance/reprice.ts | Proof: e2e/review.spec.ts (nudge → details → sent → switch in 2 steps), reduced-motion.spec.ts, layout.spec.ts
- [x] T-007 (F6) Database schema, migrations, DB client (Neon / PGlite), least-privilege role | Files: src/lib/db/*, drizzle/*, drizzle.config.ts | Proof: db.test.ts (migrations apply on PGlite, role grants)
- [x] T-008 (F6) `POST /api/events` with Zod catalog and rate limits, `GET /api/health` | Files: src/app/api/events/route.ts, src/app/api/health/route.ts, src/lib/events/{catalog,schema}.ts, src/lib/ratelimit.ts, src/lib/db/log.ts | Proof: events.api.test.ts (202, 400, 413, 429 per id and global), health.api.test.ts
- [x] T-009 (F6) Client tracker (anon id, session id, batching, keepalive) wired into F1, F2, F3 | Files: src/lib/events/{client,track}.ts, src/lib/db/client.ts, playwright.config.ts, pages from T-003, T-004, T-006 | Proof: client.test.ts, e2e/events.spec.ts (review flow stores `sure_review_requested`)
- [x] T-010 (F7) Ordered funnel query, `GET /api/funnel`, sample data | Files: src/lib/funnel/*, src/app/api/funnel/route.ts | Proof: funnel.query.test.ts (user who skips a step, out-of-order user, date range, mine), funnel.api.test.ts (sample never touches DB)
- [x] T-011 (F7) `/funnel` page: review flow first, flow picker, date range, "Only my session", "Sample data" toggle | Files: src/app/funnel/page.tsx, src/components/FunnelChart.tsx, src/components/FunnelView.tsx, src/lib/funnel/definitions.ts (FLOW_NAMES), src/lib/funnel/dates.ts, e2e/routes.ts | Proof: e2e/funnel.spec.ts (my clicks appear with "Only my session"), layout.spec.ts
- [x] T-012 (release) Neon wired to the Vercel previews (Vercel itself is connected since T-001): migrations run, `/api/health` up from India, cold start measured | Files: docs/STATUS.md, README.md (deploy and migration steps) | Proof: health check output on the preview URL in the PR; owner action O-9 done
- [x] T-013 (F4) Plan: actions list, utilisation meters with card spend edit and 30% "common guidance" target | Files: src/app/plan/page.tsx, src/components/PlanView.tsx, src/components/UtilisationMeter.tsx, src/lib/plan/actions.ts, src/lib/plan/utilisation.ts, src/lib/store/state.ts | Proof: e2e/plan.spec.ts, utilisation.test.ts, layout.spec.ts
- [x] T-014 (F4) Due dates with .ics download | Files: src/lib/ics.ts, src/components/DueDates.tsx | Proof: ics.test.ts (valid VEVENT), e2e/plan-simulate.spec.ts download check
- [x] T-015 (F4) Monthly streak, next update estimate, "Simulate next update", Sure alert handoff | Files: src/components/{Streak,SimulateButton,AlertCard}.tsx | Proof: e2e/plan-simulate.spec.ts (alert fires and nudge appears after band cross)
- [x] T-016 (F5) Report check steps 1 and 2 | Files: src/app/report/page.tsx, src/app/report/issue/page.tsx, src/lib/personas/report.ts | Proof: e2e/report.spec.ts (P3 flags, P1 "No issues found"), layout.spec.ts
- [x] T-017 (F5) Step 3: Sure dispute help, estimated score and rupee effect, status tracker | Files: src/app/report/help/page.tsx | Proof: e2e/report.spec.ts stores `sure_dispute_help_requested` in 3 steps
- [x] T-018 (F9) `/case-study` simple version, decisions parsed from docs/DECISIONS.md, live metrics | Files: src/app/case-study/page.tsx, src/lib/decisions.ts | Proof: decisions.test.ts, e2e/case-study.spec.ts, layout.spec.ts
- [x] T-019 (F10) Metadata and OG images for `/`, `/case-study`, `/funnel` | Files: src/app/**/opengraph-image.tsx, metadata exports | Proof: e2e/meta.spec.ts (unique titles, og:title, og:description, og:image 1200x630, footer label)
- [x] T-020 (F8) Honesty pass: every rupee number links to its assumptions, simulated and estimated labels, "Demo: nothing was sent" on every Sure action | Files: components from earlier tasks | Proof: e2e/honesty.spec.ts
- [x] T-021 (sources) Verify [VERIFY] items (repo rate, band and switch rates, BT fees, dispute rule, Neon restore window) and update defaults; if a requirement changes, raise a change request | Files: src/config/assumptions.ts, docs/PRD.md sources table (facts only) | Proof: assumptions.test.ts updated, sources dated in the PR

## M2: polish

- [x] T-022 (motion) Motion polish: refined transitions and micro-interactions, still reduced-motion safe | Proof: reduced-motion.spec.ts on every route
- [x] T-023 (a11y) Accessibility: axe on every route, keyboard paths, focus states, contrast | Proof: e2e/a11y.spec.ts
- [x] T-024 (layout) Laptop layouts for every screen (two columns where useful) | Proof: layout.spec.ts plus screenshots in the PR
- [ ] T-025 (perf) Performance budget: Lighthouse mobile 90+, LCP < 2.5 s, measured on the public production URL after release (D-060, median of 3 per entry page). Also (owner, 2026-12-20, D-057): persona cards become real links (for example /dashboard?persona=P2), so a tap before hydration still opens the dashboard; the dashboard reads the persona from the link and saves it; `persona_selected` still fires once | Proof: Lighthouse on production after release (local numbers in PR #36); e2e slow-JS test (tap before hydration opens the dashboard), events.spec.ts (persona_selected once)
- [x] T-028 (perf, D-061) Static server h1 on /review/details, /report and /plan; the plan h1 becomes "Your plan" with the name in the line below | Files: src/app/review/details/view.tsx, src/app/report/view.tsx, src/components/PlanView.tsx | Proof: e2e/perf.spec.ts (h1 in the server HTML, same element after hydration), layout and a11y specs
- [ ] T-026 (F9) Case study polish: show the featured decisions D-002, D-053 (instead of D-003, D-063), D-004, D-006, D-007, D-009, D-010, D-012 (a "featured" mark in DECISIONS.md, owner 2026-12-19), each with its why, plus a link to the full log on GitHub | Proof: e2e/case-study.spec.ts, layout.spec.ts
- [ ] T-027 (F10) Share image heading in Montserrat (one weight, 800 or 900) to match the site; the font file stays within the 500 KB image bundle limit (owner, 2026-12-19: the first thing Sure sees when the link is shared) | Files: src/lib/og/image.tsx | Proof: e2e/meta.spec.ts (1200 x 630 PNG), the image checked by eye in the PR

## M3: extras (only after the owner approves each one)

None yet. Candidates from step 4: spread check, nudge copy A/B test, enquiry guard, share card, PostHog adapter, FD secured card tip.
Candidate from the owner (2026-12-19): on `/funnel`, show a summary of all flows, or open the first flow that has data, so a first-time viewer does not see only zeros. Not built.

## Bugs and small changes

- [x] S-001 Case study: streak honesty line (C-516) and the combined funnel request in Next steps (C-512) | Files: src/lib/caseStudy/metrics.ts, src/app/case-study/* | Proof: metrics.test.ts, e2e/case-study.spec.ts
- [x] S-002 CR-007 (PRD F8 v0.7): home promise drops its assumptions link; honesty scan accepts numbers whose assumptions are written alongside | Files: src/app/page.tsx, e2e/honesty.spec.ts, e2e/landing.spec.ts | Proof: honesty.spec.ts, landing.spec.ts
- [x] B-001 Flaky "rupees update within 100 ms": the time was taken from outside the update (automation and scheduling included); the page now measures it itself (performance mark at the edit, measure at the commit) | Files: src/lib/perf.ts, src/components/{AssumptionsSheet,DashboardView}.tsx, e2e/dashboard.spec.ts | Proof: perf.test.ts, dashboard.spec.ts, 5 full Chromium runs
- [x] B-002 Flaky landing pick: tests clicked a persona card (a button) before React hydrated, so the click was lost; they now wait for hydration | Files: e2e/nav.ts, e2e/{dashboard,events,landing}.spec.ts | Proof: reproduced with 3 s slow JS (URL stayed "/"), passes with the fix; 5 full Chromium runs
- [x] B-003 Flaky "the footer and /funnel link to the case study": a client navigation waits for the server, which under the parallel suite also serves every other test and Next's link prefetches (up to 2.1 s with 8 workers, past 8 s with slow JS), against the 5 s expect default; route-changing URL checks now wait 15 s (first per test, then globally in B-005) | Files: e2e/nav.ts, e2e/{case-study,dashboard,events,landing,report,review}.spec.ts | Proof: request timeline per navigation; 5 full Chromium runs
- [ ] B-004 Flaky "nudge rupee number nudge-monthly opens the assumptions" (e2e/review.spec.ts:37): failed once in a full Chromium run on 2026-12-20; the error text was not kept. Not reproduced since: 80 repeats with 10 workers, 5 full runs with trace, and a click forced before React's effects (the hash-to-sheet race ruled out). Left open; Playwright now keeps a trace and a screenshot of every failure, so the next one comes with evidence | Files: playwright.config.ts | Proof: next failure's trace
- [x] B-005 Test timing set once in the config (owner, 2026-12-20): CI retries 0 (a retry hid flaky tests and lost their traces), 4 local workers (8 shared one server), expect timeout 15 s and navigation timeout 20 s globally; the per-test 15 s waits (NAV, NET) are removed | Files: playwright.config.ts, e2e/*.ts, AGENTS.md | Proof: full Chromium suite 3 times
- [ ] B-006 Flaky "layout shift under 0.1 on /case-study (phone, first visit)" (e2e/perf.spec.ts): failed once in a 10x run of perf.spec under load (T-028, 2026-12-20). The error text was lost (my output filter kept only the title, and the next run cleared test-results). Not reproduced in 20 more 10x runs (200 runs of this test), in 30 runs at 4 workers, or with fonts held back 1.5 s (no shift). Open until a failure comes with its trace (B-004 evidence capture is on).
- [x] B-008 Flaky "home: the three persona cards sit in one row" (e2e/laptop.spec.ts, CI on PR #38): the cards were measured during their staggered rise-in (a transform), so their tops differed by 2.4 px. Fix: openAt waits for every animation on the page to finish. Proof: laptop.spec 10x under load.
