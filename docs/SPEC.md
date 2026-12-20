# SPEC: ScoreUp (Demo for Sure)

Version: 1.4 (plan lock after G2, 2026-12-18; 1.1 adds WebKit, early Vercel previews, owner setup order: D-023 to D-026; 1.2 applies CR-002: D-027 to D-029; 1.3 applies CR-003: D-034, D-035; 1.4 applies CR-005: D-040)
Implements: docs/PRD.md v0.5
Decisions: docs/DECISIONS.md
Tasks: docs/TASKS.md

## 1. Architecture

```text
Browser (phone / laptop)
  │  pages: static or server-rendered by Next.js, served from Vercel's CDN
  │  state: Zustand store persisted in localStorage ("scoreup:v1")
  │  events: batched by lib/events/client.ts → POST /api/events
  ▼
Vercel (Next.js 16.5 App Router, Node.js runtime, functions in sin1 Singapore)
  ├─ /api/events   validate (Zod) → rate limit → insert
  ├─ /api/funnel   ordered funnel counts (aggregate only)
  └─ /api/health   DB round trip check
  ▼
Neon Postgres (aws-ap-southeast-1 Singapore), Drizzle ORM, HTTP driver
```

- All finance and score logic is pure TypeScript in `src/lib`, with no React and no DB,
  so it is unit tested in isolation.
- Pages never block on the database. Only `/funnel`, `/case-study` (metrics block) and
  the API routes touch it.
- Dev and test use PGlite (Postgres in-process) through the same Drizzle schema, chosen
  by `DATABASE_URL=pglite://memory`. `next dev` without `DATABASE_URL` (no `.env.local`)
  also uses PGlite; this never applies on Vercel (D-040). The app refuses `pglite://` anywhere on
  Vercel (when `VERCEL` is set: preview and production), never only in production (D-035).
- Rendering model (CR-002, D-028): `cacheComponents` and `partialPrefetching` are on, as
  create-next-app 16.5 sets them. Data fetching is dynamic by default: anything that
  reads the database (`/funnel`, the `/case-study` metrics block) sits inside
  `<Suspense>` with a fallback, so the static shell still prerenders. No route exports
  `runtime` (Cache Components runs on the Node.js runtime and rejects that export).

## 2. Dependencies (approved by G2; nothing else without asking)

Runtime: `next@16.5.3`, `react@19`, `react-dom@19`, `zod@4`, `drizzle-orm@0.45`,
`@neondatabase/serverless@1`, `zustand@5`, `motion@15`.

Dev: `typescript` (the version create-next-app 16.5.3 installs), `@types/node`,
`@types/react`, `@types/react-dom`, `eslint` + `eslint-config-next@16.5.3`,
`tailwindcss@4` + `@tailwindcss/turbopack@4` (CR-002, D-027), `vitest@5`,
`@electric-sql/pglite@0.6`, `drizzle-kit@0.31`, `@playwright/test@1.66`,
`@axe-core/playwright@4` (M2), `@fontsource/montserrat@5` (latin 900 woff for the share image only, D-062).

Dependency upgrades, including ones suggested by Next.js CLI output, are Stop-and-ask:
versions change only with `APPROVED CHANGE` (D-029).

Exact versions are pinned in `package-lock.json` by T-001.

## 3. Folder map

```text
src/app/                    routes (see section 6), layout, opengraph-image files
src/app/api/events/route.ts
src/app/api/funnel/route.ts
src/app/api/health/route.ts
src/components/             UI parts (ScoreCard, BandBar, Nudge, StepShell, DemoChip, Footer ...)
src/config/brand.ts         product name "ScoreUp", label "Demo for Sure", footer text
src/config/assumptions.ts   default loan, repo rate (checked), band and partner spreads (assumptions); rate = repo + spread
src/lib/finance/            emi.ts, savings.ts            (pure)
src/lib/score/              bands.ts, simulate.ts, streak.ts (pure)
src/lib/personas/           personas.ts (P1, P2, P3 mock data)
src/lib/store/              store.ts (Zustand + persist, versioned)
src/lib/events/             catalog.ts, schema.ts, client.ts
src/lib/funnel/             definitions.ts, query.ts, sample.ts
src/lib/db/                 schema.ts, client.ts
src/lib/ratelimit.ts
src/lib/decisions.ts        parses docs/DECISIONS.md at build time for /case-study
drizzle/                    SQL migrations
e2e/                        Playwright tests (flows, layout, reduced motion, axe)
.github/workflows/ci.yml
```

Unit and API tests sit next to the code as `*.test.ts`.

## 4. Data model

### Browser (localStorage key `scoreup:v1`)

```ts
type StoredState = {
  version: 2;                  // v2: assumptions hold repo rate + spreads (PRD v0.8)
  anonId: string;              // crypto.randomUUID(), created on first visit
  personaId: 'P1' | 'P2' | 'P3' | null;
  assumptions: Assumptions;    // user edits over defaults
  cardSpends: Record<string, number>; // per mock card id
  actionsDone: string[];       // action ids done this cycle
  streakMonths: number;
  cycle: number;               // number of "Simulate next update" taps
  score: number;               // current simulated score
  alertEnabled: boolean;
  reviewRequested: boolean;
  disputeHelpRequested: boolean;
  noticeSeen: boolean;         // first-load analytics notice
};
```

Unknown or older versions are reset to defaults (never crash on bad data).

### Postgres

```sql
create table events (
  id          bigserial primary key,
  anon_id     uuid        not null,
  session_id  uuid        not null,
  name        text        not null,
  flow        text,
  step        smallint,
  persona     text,
  props       jsonb       not null default '{}',
  device      text        not null check (device in ('mobile','desktop')),
  client_ts   timestamptz,
  created_at  timestamptz not null default now()
);
create index events_name_created on events (name, created_at);
create index events_anon_created on events (anon_id, created_at);

create table rate_counters (
  key          text primary key,     -- 'anon:<uuid>:<yyyy-mm-ddThh:mm>' or 'global:<yyyy-mm-dd>'
  count        integer not null,
  expires_at   timestamptz not null
);
```

- No IP address, no user agent string, no free text. `props` holds only numbers and
  enums, checked by Zod per event name.
- Least privilege: migrations create role `scoreup_app` with `select, insert` on
  `events` and `select, insert, update, delete` on `rate_counters`. The app connects
  as `scoreup_app` (`DATABASE_URL`); migrations use the owner role
  (`DATABASE_URL_MIGRATE`), only from a developer machine or a manual workflow.
- Expired `rate_counters` rows are deleted by the insert path (small batch per request).

## 5. Interfaces

### Event catalog (`src/lib/events/catalog.ts`)

| Event | Flow | Step | Props |
|---|---|---|---|
| `landing_viewed` | activation | 1 | – |
| `persona_selected` | activation | 2 | – |
| `calculator_viewed` | activation | 3 | `gapRupees` |
| `assumption_changed` | – | – | `field` (enum) |
| `reprice_nudge_shown` | review | 1 | `fromBand`, `toBand`, `savingRupees` |
| `sure_review_started` | review | 2 | – |
| `loan_details_confirmed` | review | 3 | `edited` (bool) |
| `sure_review_requested` | review | 4 | `savingRupees` |
| `switch_offer_shown` | switch | 1 | `savingRupees` |
| `sure_switch_requested` | switch | 2 | – |
| `plan_viewed` | plan | 1 | – |
| `action_completed` | plan | 2 | `actionId` (enum) |
| `score_update_simulated` | plan | 3 | `delta`, `bandCrossed` (bool) |
| `sure_alert_offered` | alert | 1 | – |
| `sure_alert_enabled` | alert | 2 | – |
| `dispute_started` | dispute | 1 | – |
| `dispute_item_flagged` | dispute | 2 | `issue` (enum) |
| `dispute_issue_confirmed` | dispute | 3 | – |
| `sure_dispute_help_requested` | dispute | 4 | `scoreGain` |
| `funnel_viewed` | – | – | `mine` (bool), `sample` (bool) |
| `case_study_viewed` | – | – | – |

Rupee props are rounded to the nearest ₹1,000 (no exact personal amounts).

### `POST /api/events`

- Header `x-scoreup-anon: <uuid>` (required).
- Body: `{ "events": [{ "name", "sessionId", "persona", "flow", "step", "props", "clientTs", "device" }] }`,
  1 to 20 events, body at most 8 KB.
- Order of checks: size → JSON → Zod (name must be in the catalog, props must match that
  name's schema) → rate limit → insert.
- Responses: `202 {"accepted": n}`, `400` invalid, `413` too large, `429` rate limited,
  `503` database down. The client never shows these to the user and never retries more
  than once.
- Rate limits: 60 events per anon id per minute; 50,000 events per day globally.
  Counters use `insert ... on conflict (key) do update set count = count + n`.

### `GET /api/funnel`

- Query: `flow` (catalog flow), `from`, `to` (ISO dates, max 90 days), `mine` (`0|1`),
  `sample` (`0|1`). `mine=1` reads the anon id from the `x-scoreup-anon` header, never
  from the URL.
- Response: `{ "flow", "from", "to", "sample": bool, "steps": [{ "name", "label", "users", "dropPct" }] }`.
- Ordered rule: for each anon id, t1 = first time of step 1 in range; tN = first time of
  step N with time > t(N-1). A user counts at step N only if tN exists. Built as one SQL
  query with one join per step (flows have at most 4 steps).
- `sample=1` returns fixed counts from `src/lib/funnel/sample.ts` with `"sample": true`.
  Sample data is never written to the database.
- Read limit: 600 requests per minute globally (same counter table); 4 reads per /case-study view, so 150 views a minute (B-007, D-065, was 120).
- `Cache-Control: no-store`.

### `GET /api/health`

`200 {"ok": true, "db": "up", "ms": <round trip>}` or `503 {"ok": false, "db": "down"}`.
Used before the demo and to measure the Neon cold start.

## 6. Screens and routes (approved direction: docs/mockup.html v3)

| Route | Feature | Content |
|---|---|---|
| `/` | F1 | Promise in rupees, three persona cards, first-load analytics notice |
| `/dashboard` | F2, F3 entry | Score card (count-up, band bar), rupee gap, assumptions sheet, reprice nudge when a band is crossed, streak summary |
| `/review/details` | F3 step 1 | Mock loan details to confirm or edit, demo strip, "Request review" |
| `/review/sent` | F3 step 2 | Request received, timeline, demo strip, "If your bank says no" switch card (S-001, D-064), switch confirmation |
| `/plan` | F4 | Up to 3 actions, utilisation meters, due dates with .ics, monthly streak, next update estimate, "Simulate next update", Sure alert card |
| `/report` | F5 step 1 | Mock report items, flagged items |
| `/report/issue` | F5 step 2 | Issue type, usual proof |
| `/report/help` | F5 step 3 | Summary, estimated score and rupee effect, "Let Sure's team raise and follow up this dispute", status tracker |
| `/funnel` | F7 | Flow picker (review first), date range, "Only my session", "Sample data" toggle |
| `/case-study` | F9 | Problem, User, Key decisions (from DECISIONS.md), What we cut, Metrics (live), Next steps |
| `/privacy` | F8 | What is stored, where, how long |

Layout: phone first. Bottom tab bar (Home, Plan, Report) under 768 px; top nav above.
Laptop dashboard is two columns (score and rupees left, nudge or step panel right).
Every page: "Demo for Sure" chip in the header, footer
"ScoreUp · Demo for Sure · not an official Sure product · Mock data only", links to
Funnel, Case study, Privacy.

Design tokens (`src/app/globals.css`): bg `#100F0F`, surface `#1A1918`, lime `#E1FF8F`,
green `#01875F`, orange `#FF9500`, muted `#A8A8A8`. Montserrat and JetBrains Mono through
`next/font` (self-hosted, no request to Google at runtime). Lime is used for the
primary button and the key rupee number on a screen, and for the brand accents in the
approved mockup: the logo "Up", the "Demo for Sure" chip, the active tab, the first-load
notice border and the band fill (D-034). For visuals, the approved mockup
(`docs/mockup.html`) wins over this text.

## 7. Logic

### Finance (`src/lib/finance`)

- `emi(principal, annualRatePct, months)` = P·r·(1+r)^n / ((1+r)^n − 1), r = rate/1200.
- `saving(principal, fromRate, toRate, months)` returns `{ emiDiff, totalInterestDiff }`.
- Rounded to the rupee only for display. Golden tests: ₹50L, 240 months:
  7.90% → ₹41,511; 7.15% → ₹39,216 (Sure blog check of the formula). Defaults (PRD v0.8):
  8.65% → ₹43,867.01; 8.15% → ₹42,289.97; 8.00% → ₹41,822.00; 8.65% vs 8.15% → ₹1,577/month,
  ₹3,78,490 total; 8.65% vs 8.00% → ₹4,90,802 total. P3 (₹38L, 180 months) 8.65% vs 8.15%:
  ₹37,754.97 − ₹36,644.60 = ₹1,110.37 × 180 = ₹1,99,866.
- Rates (`src/config/assumptions.ts`): `rates(a)` gives every rate as repo + spread, rounded
  to 2 decimals; `spreadFor` turns a typed rate into a spread. Rates show with 2 decimals.

### Bands (`src/lib/score/bands.ts`)

`<650`, `650–699`, `700–749`, `750–799`, `800+`, each mapped to repo + the editable spread in
`assumptions`. Score range 300 to 900.

### Score simulation (`src/lib/score/simulate.ts`), illustrative, labelled "Simulated"

| Action | Points per update |
|---|---|
| Every card at or below the utilisation target | +12 |
| Utilisation reduced but still above target | +5 |
| Month paid on time (streak +1) | +5 |
| Dispute resolved that removes a wrong loan (P3) | +25 (estimate shown in F5) |
| No actions done | +0 |

Capped at 900. A band cross is detected by comparing bands before and after.
With these points, Ananya (P2, 735) reaches 752 after one update with both actions, as in
the mockup.

### Streak (`src/lib/score/streak.ts`)

Consecutive on-time months from the persona's history plus months marked on time in the
app; at most +1 per simulated cycle; a missed month in history restarts the count.

### Next score update estimate

Today + 14 days (fortnightly reporting, RBI/2024-25/60), shown as "~<date>, estimate".

## 8. Motion (M1)

- Score count-up 800 ms ease-out (Motion `animate`), screen-reader text holds the final
  value (`aria-label`), not the counting numbers.
- Band cross: band bar fill 700 ms, then "New band" label and a single nudge highlight.
- Step transitions: 250 ms 12 px slide between flow steps (no fade since D-056).
- `prefers-reduced-motion: reduce` (Motion `useReducedMotion` + CSS media query): final
  state at once, no running animations.

M2 polish (T-022, D-056):
- Lists (persona cards, plan steps, funnel steps, the case study contents and decisions,
  the privacy sections after the intro) enter one item after another: 400 ms rise, 60 ms apart, up to 8 items.
- The assumptions sheet slides in over 250 ms when it opens.
- Buttons and links ease colour changes over 150 ms and press in to 98% scale.
- All of it stops under reduced motion (`e2e/motion.spec.ts`, `e2e/reduced-motion.spec.ts`).
- Owner rule (2026-12-20): the main heading (`h1`) and the key rupee number
  (`[data-key-number]`) of every page are visible from the first frame: no animation on
  them or a parent starts below full opacity. So the step transition only slides, the home
  promise does not rise in, and the nudge after a band cross shows at once with only its
  highlight ring (after the 1 s band fill); this replaces the nudge pop-in shown in
  `docs/mockup.html`. `e2e/motion.spec.ts` checks every route.

## 9. Security (OWASP ASVS Level 1 scope)

- Input: Zod on every API input; body size cap; event name allowlist; date range cap.
- Output: React escaping; no `dangerouslySetInnerHTML` except the build-time parsed
  DECISIONS table, which is rendered as text.
- Headers (`next.config.ts`): `Content-Security-Policy` with `default-src 'self'`,
  `script-src 'self' 'unsafe-inline'` (no third-party scripts; nonce CSP is an M2 option),
  `style-src 'self' 'unsafe-inline'`, `img-src 'self' data:`, `connect-src 'self'`,
  `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`;
  `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera,
  microphone, geolocation off).
- Secrets: only in Vercel env vars and local `.env.local` (git-ignored). `.env.example`
  lists names only: `DATABASE_URL`, `DATABASE_URL_MIGRATE`.
- DB role with least privilege (section 4). No PII stored.
- CI runs `npm audit --audit-level=high` (fails on high or critical).
- No forms send personal data. Sure actions are demos and send nothing.

## 10. Test plan

| Level | Tool | What |
|---|---|---|
| Unit | Vitest | finance golden numbers; bands; simulate (each action, cap, band cross); streak (missed month, once per cycle); assumptions validation (empty, negative, rate > 20%, tenure > 30); store migration (bad or old data resets); event schemas; DECISIONS parser |
| API | Vitest + PGlite | `/api/events`: 202, 400 unknown name, 400 bad props, 413 size, 429 per id and global; `/api/funnel`: ordered rule with a user who skips a step, a user who does steps out of order, mine filter, date range, sample never touches DB; `/api/health` up and down |
| End to end | Playwright, projects `chromium` and `webkit`, against `next build && next start` with PGlite | main flows (both engines): activation, review + switch, plan + simulate + alert, dispute + Sure help; funnel shows my own clicks |
| Layout | Playwright, projects `chromium` and `webkit` | every route in `e2e/routes.ts` at 360, 375 (mobile emulation: `isMobile`, `hasTouch`) and 1440 px: `innerWidth` equals the viewport and `document.scrollWidth <= clientWidth`; on failure, print the elements past the right edge |
| Reduced motion | Playwright, project `chromium` | context with `reducedMotion: 'reduce'`: 50 ms after load the score shows its final value and `document.getAnimations()` has no running animation; with `'no-preference'`, the count-up is running |
| API smoke (G3, first step; owner 2026-12-20) | Agent (owner while the preview needs a Vercel login) | before the human walk-through, on the preview: `GET /api/health` is 200 with `db: "up"`, one write (`POST /api/events`, 202) and one read (`GET /api/funnel?flow=review&mine=1` with the same `x-scoreup-anon` header, 200 and the written event counted); any 503 stops G3 |
| Real device (G3) | Owner, iPhone Safari | the G3 checklist on the preview URL; WebKit in CI is close to Safari but not the same |
| Accessibility (M2) | `@axe-core/playwright` | every route, no serious or critical violations |
| Performance (M2) | Lighthouse | mobile performance 90+, LCP < 2.5 s: median of 3 Lighthouse CLI runs per entry page (/, /dashboard, /privacy, /case-study, /funnel) on the public production URL after release (D-060) |

The layout and reduced-motion checks come from the script used on the mockup
(2026-12-18) and land in T-001, so CI runs them from the first UI task on.

## 11. CI (`.github/workflows/ci.yml`)

On every pull request and every push to `main` and `release`: one job with id and name
`ci` (this is the required status check name): `npm ci` → `npm run lint` →
`npm run typecheck` (`tsc --noEmit`) → `npm test` (Vitest, unit + API) →
`npm run build` → `npx playwright install --with-deps chromium webkit` →
`npm run e2e` (Chromium and WebKit projects) → `npm audit --audit-level=high`.
Runs on `ubuntu-latest`, Node 24. Workflow permissions: `contents: read`.
No secrets are needed in CI (PGlite).

## 12. Environments, release and rollback

| Environment | Branch | Database | Who triggers |
|---|---|---|---|
| Local | any | PGlite (`pglite://memory`) or a Neon dev branch | developer |
| Preview | every branch and PR (from T-001) | none until T-012, then Neon branch `preview` | Vercel, automatic |
| Production | `release` only | Neon `production` branch (the default branch; named `main` in older Neon projects) | merge `main` → `release`, only after G4 |

- Vercel is connected from T-001, so every PR gets a preview URL in a PR comment.
- Until T-012, previews have no `DATABASE_URL`. Pages work; `/api/events` and
  `/api/funnel` return `503` and the client ignores it. The app never falls back to
  PGlite on Vercel (`VERCEL` is set).
- Vercel production branch is set to `release`. Merging a PR into `main` never releases
  to production.
- Rulesets (owner, section 14) on `main` and `release`: PR required (0 approvals),
  no force push, no deletion, linear history, required check `ci`.
- Merge mode B applies to task PRs into `main`. The `main` → `release` PR is merged only
  after the owner says `APPROVED DEPLOY`.
- Migrations are additive in v1 (no drops, no renames). They run manually with
  `npm run db:migrate` against the target before the release merge.
- Rollback: Vercel Instant Rollback to the previous production deployment, then revert
  on `release`. Events data is non-critical; Neon point-in-time restore covers it
  (free plan: up to 6 hours of history, up to 1 GB of changes; https://neon.com/docs/introduction/plans, checked 2026-12-19).
- Version: `package.json` version, tagged `v<x.y.z>` on `release`. First release: v1.0.0 (D-063).
- Emergency: if production is broken, the agent may merge a revert-only PR into `release`
  without a new `APPROVED DEPLOY`, and tells the owner right away (D-063).

## 13. Monitoring

- `/api/health` checked before every demo and after each release: at release, after 1 hour and the next day (D-063).
- Vercel function logs for 4xx/5xx on `/api/*`.
- Main journey check after release: landing → Ananya → simulate → review → sent →
  `/funnel` (mine) shows the clicks.

## 14. Owner actions (cannot be done by the agent), in time order

Sign-ins, passwords and tokens stay with the owner. The agent never pushes to `main`
directly, so the first push of `main` is the owner's.

| # | Action | Needed before |
|---|---|---|
| 1 | Create an empty public GitHub repository (no README, .gitignore or license) | T-001 starts |
| 2 | Push the local `main` (plan lock commit) to it | T-001 starts |
| 3 | Create the `release` branch from `main` on GitHub | T-001 starts (Vercel tracks it) |
| 4 | Install GitHub CLI and run `gh auth login`, so the agent can open and merge PRs | T-001 starts |
| 5 | Repo settings: squash merge only, auto-delete head branches, Actions workflow permissions read-only | T-001 starts |
| 6 | Rulesets for `main` and `release`: require PR (0 approvals), block force pushes, restrict deletions, require linear history (no status check yet) | T-001 starts |
| 7 | Vercel: import the repo (Hobby, Next.js preset, Vercel app on this repo only), production branch `release`, function region `sin1`, Node.js 24.x | T-001 starts |
| 8 | Add the required status check `ci` to both rulesets (possible only after it has run once, on the T-001 PR) | T-001 merge |
| 9 | Neon: project in `aws-ap-southeast-1`; add `DATABASE_URL` (app role) for Preview and Production in Vercel; keep `DATABASE_URL_MIGRATE` local only | T-012 starts |
| 10 | Real iPhone Safari check of the preview (WebKit in CI is not real Safari) | G3 |
| 11 | `APPROVED PREVIEW`, then `APPROVED DEPLOY` | G3, G4 |
