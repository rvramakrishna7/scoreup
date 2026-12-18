# Decisions

Format: `D-000 | date | decision | why | options rejected | approved by`
`/case-study` reads this file, so keep one decision per line.

D-001 | 2026-12-18 | Responsive web app on Next.js 16.5 (App Router, TypeScript) hosted on Vercel | Owner's choice; listed in Sure's JD; one codebase for phone and laptop | Native app, Flutter, plain static site | Owner (G1, G2)
D-002 | 2026-12-18 | Mock personas only, no login, no real bureau data, no PAN or phone | Privacy and a safe public demo | Real bureau pull, login with OTP | Owner (G1)
D-003 | 2026-12-18 | Score to rupees uses editable, illustrative band rates | Sure's own blog says score is only one part of the spread, so rates must not look like facts | Fixed bands, claimed real bank rates | Owner (G1)
D-004 | 2026-12-18 | Streak counts months of on-time payments, not days | Matches how credit scores actually move; no daily guilt loop | Daily streak | Owner (PRD v0.2)
D-005 | 2026-12-18 | Score updates come from a "Simulate next update" button | Shows the effect of actions in a demo without waiting weeks | Real time passing | Owner (PRD v0.2)
D-006 | 2026-12-18 | Every main flow ends in a Sure action; no do-it-yourself path | Sure earns when users act through Sure | DIY bank email, download-only dispute letter | Owner (CR-001, APPROVED CHANGE)
D-007 | 2026-12-18 | Key conversion is `sure_review_requested` | It is the action that creates value for the user and revenue for Sure | Email copied, calculator viewed | Owner (CR-001)
D-008 | 2026-12-18 | Chip "Demo for Sure"; footer and OG image "Demo for Sure · not an official Sure product" | A public link in Sure's style must not be mistaken for a real Sure product | "Concept, not an official Sure product" only; no label | Owner (CR-001)
D-009 | 2026-12-18 | Balance transfer offer shows savings "before switching fees" with Sure's commission disclosure | Honest about costs and incentives | Net savings with guessed fees; no disclosure | Owner (CR-001)
D-010 | 2026-12-18 | Neon Postgres for events | Supabase free projects pause after about a week idle, which could break the demo | Supabase, localStorage only | Owner (G2)
D-011 | 2026-12-18 | Vercel functions in sin1 and Neon in aws-ap-southeast-1, both Singapore | Neon has no Mumbai region; keeping both in one region avoids a cross-region hop per query | Vercel bom1 + Neon Singapore; Vercel bom1 + Supabase Mumbai | Owner (G2)
D-012 | 2026-12-18 | Funnel is ordered: a user counts at step N only if they did step N-1 earlier in the same flow | Unordered counts overstate conversion | Simple per-event counts | Owner (G2)
D-013 | 2026-12-18 | Rate limit: per anonymous id plus a global daily cap; Vercel firewall rule only if free on Hobby | Enough for a demo without new services | Redis or Upstash, in-memory limiter | Owner (G2)
D-014 | 2026-12-18 | `/funnel` is public, counts only, with a "Sample data" toggle off by default that never mixes with real data | Interviewer can see their own clicks; sample data stays honest | Passcode; seeding fake events | Owner (PRD v0.2, CR-001)
D-015 | 2026-12-18 | Basic motion in M1 (count-up, band cross, step transitions), respecting reduced motion | The band-cross moment is the core hook | Motion only in M2 | Owner (CR-001)
D-016 | 2026-12-18 | Layout (360, 375, 1440 px) and reduced motion are proven by Playwright tests on every page, in CI | A manual check reported a fixed overflow that was not fixed | Manual screenshots | Owner (G2)
D-017 | 2026-12-18 | Production deploys only from the `release` branch; `main` gets preview deploys | Workflow rule: a merge must not release to production | Auto-deploy `main` to production | Owner (G2)
D-018 | 2026-12-18 | Merge mode B: the agent merges task PRs into `main` when CI is green and the review is clean | Owner's choice | Mode A (owner merges) | Owner (G2)
D-019 | 2026-12-18 | PGlite for API tests, end-to-end tests and CI; no database secrets in CI | No Docker on this Windows machine; no secrets to leak | Docker Postgres, a Neon branch per CI run | Pending owner go on SPEC
D-020 | 2026-12-18 | App connects with a least-privilege role (`scoreup_app`); migrations use the owner role, run manually | Limits damage if the app is abused | One owner connection string everywhere | Pending owner go on SPEC
D-021 | 2026-12-18 | CSP without nonces in M1 (`'unsafe-inline'` scripts, no third-party scripts); nonce CSP is an M2 option | Nonce CSP forces dynamic rendering of every page | Nonce CSP in M1, no CSP | Pending owner go on SPEC
D-022 | 2026-12-18 | Score simulation points: +12 all cards at target, +5 partial, +5 on-time month, +25 dispute fix (estimate), cap 900 | Illustrative but consistent with the mockup (735 → 752) | Bureau-like model | Pending owner go on SPEC
