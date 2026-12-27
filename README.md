# ScoreUp

What your credit score is worth in home-loan rupees, and the Sure action that saves them.
**Demo for Sure · not an official Sure product.**

**[Live demo](https://scoreup-sure.vercel.app)** · **[Case study](https://scoreup-sure.vercel.app/case-study)**

<p>
  <img src="docs/images/home-375.png" alt="ScoreUp home on a phone (375 px): crossing 750 could save you ₹3.8 lakh in interest on a ₹50 lakh home loan" width="240">
  &nbsp;
  <img src="docs/images/dashboard-1440.png" alt="ScoreUp dashboard on a laptop (1440 px): Ananya's score 735, now 8.65%, at 750+ 8.15%, ₹3,78,490 less interest over 20 years" width="560">
</p>

Mock data only: no login, no real bureau data, and nothing is sent to Sure, a bank or a bureau.

## Try it in 2 minutes

1. On the home page, under **Pick a borrower to try**, choose **Ananya**. The dashboard shows
   **What your score is worth**: 735 today, and **₹3,78,490** less interest over 20 years at 750+.
2. Open **Plan**. On the first two steps tap **Mark as done**, then **Simulate next update**:
   "Simulated score: 752 (▲ 17)" and **You moved up a band**.
3. Tap **Let Sure review my rate**, check **Confirm your loan details**, then
   **Request review**: **Request received**, with the switch option below it.
4. Back on the home page, under **Or try someone else**, choose **Farhan**. Open **Report**,
   tap **Not mine** on the flagged loan, then **Confirm issue** and
   **Let Sure's team raise and follow up this dispute**.
5. Open **Funnel** (footer) and turn on **Only my session**: your own clicks, step by step.

## Problem and approach

A home loan rate is the RBI repo rate plus a spread, and the credit score is one input to that
spread. Borrowers rarely see what a few points are worth, so they neither fix the score nor ask
for a better rate. ScoreUp turns the score into rupees, shows the 2 or 3 actions that move it,
and ends every flow in a Sure action: a rate review, a dispute, or a switch.

## Key features

- **Rupee gap:** score to rate band to EMI and total interest, with every assumption visible and
  editable.
- **Action plan:** card use, due dates (calendar file), an on-time streak and a simulated next
  bureau update.
- **Rate review:** a two-step request after a band cross, and a switch option if the bank says no.
- **Report check:** flag a wrong item in a mock report, see what fixing it is worth, ask Sure to
  follow it up.
- **Live funnel and case study:** anonymous events, per-flow conversion, and the decisions
  behind the product.
- **Honest by design:** mock-data labels, no personal data asked, a privacy note, sources for
  every claim.

## Tech stack

Next.js 16 (App Router, React 19), TypeScript, Tailwind CSS 4, Zustand, Motion, Zod, Drizzle ORM,
Neon Postgres (PGlite in development and tests), Vercel (Singapore region), Vitest, Playwright,
axe-core.

## Architecture

- `src/lib`: pure, tested logic (EMI and rupee gap, score bands, simulation, funnel queries).
  All rupee and score numbers come from here; assumptions live in `src/config/assumptions.ts`.
- `src/app`: pages (server-rendered headings, client state in the browser) and three API
  routes: `/api/events` (validated, rate-limited inserts), `/api/funnel` (aggregate reads) and
  `/api/health`.
- Data: one `events` table with anonymous ids and no personal data; a least-privilege database
  role that can only insert and read.
- Details: [docs/SPEC.md](docs/SPEC.md).

## Quality

- 334 unit and API tests (Vitest) and 476 end-to-end test runs on Chromium and WebKit
  (Playwright), from the latest CI run on `main`.
- End-to-end tests cover every flow, layout at 360, 375 and 1440 px, reduced motion,
  layout-shift budgets and honest copy.
- Accessibility: axe (WCAG 2.2 AA) clean on every page; checked on 11 routes from 320 to 1920 px
  before release.
- Performance: Lighthouse mobile 95 to 99 on production, LCP under 1 s.
- Key decisions, each with its reason: [docs/DECISIONS.md](docs/DECISIONS.md).

## How I built it

With AI coding agents working inside an approval-gated workflow: PRD, then a locked plan, then
tests first for each task, a preview check, and a deploy approval. Every gate needs an explicit
approval; every change ships as a pull request with green CI and an independent review. See
[AGENTS.md](AGENTS.md) and [docs/WORKFLOW.md](docs/WORKFLOW.md). Product:
[docs/PRD.md](docs/PRD.md).

## Run locally

Node 24.

```bash
npm ci
npm run dev                               # http://localhost:3000, in-memory database
npm test                                  # Vitest
npx playwright install chromium webkit    # once
npm run e2e                               # Playwright
```

Also: `npm run lint`, `npm run typecheck`, `npm run build`.

## Operations

Database setup, environment variables, preview checks, releases and production checks:
[docs/OPERATIONS.md](docs/OPERATIONS.md).
