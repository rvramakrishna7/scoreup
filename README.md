# ScoreUp · Demo for Sure

A demo concept, not an official Sure product. It shows home loan borrowers what a better
credit score could save them in rupees, and ends each flow in a Sure action. Mock data
only: no login, no real bureau data, nothing is sent.

- Product: [docs/PRD.md](docs/PRD.md)
- Design and architecture: [docs/SPEC.md](docs/SPEC.md)
- Tasks and progress: [docs/TASKS.md](docs/TASKS.md), [docs/STATUS.md](docs/STATUS.md)
- Decisions: [docs/DECISIONS.md](docs/DECISIONS.md)

## Run locally

Node 24.

```bash
npm ci
npm run dev          # http://localhost:3000
```

## Checks (the same as CI)

```bash
npm run lint
npm run typecheck
npm test             # Vitest
npm run build
npx playwright install chromium webkit   # once
npm run e2e          # Playwright: flows, layout at 360/375/1440 px, reduced motion
```

## Environment variables

See [.env.example](.env.example). Values live only in Vercel and a local `.env.local`.

## Database

- Local dev, tests and CI use in-memory Postgres (PGlite): `DATABASE_URL=pglite://memory`.
  Migrations from `drizzle/` apply on start. PGlite is refused on Vercel.
- Without `DATABASE_URL` the pages work and `/api/events` and `/api/funnel` answer 503.
- Schema: `src/lib/db/schema.ts`. New migration: `npm run db:generate` (additive only in v1).

### Neon setup (owner, O-9)

1. Create the Neon project in `aws-ap-southeast-1`. The owner role from the console is
   used only for migrations.
2. On your machine, put the owner connection string in `.env.local` as
   `DATABASE_URL_MIGRATE=...` (never committed), then run `npm run db:migrate`.
   This creates the tables and the app role `scoreup_app` without a login.
3. In the Neon SQL editor, give the app role a login with a new generated password:
   `ALTER ROLE scoreup_app WITH LOGIN PASSWORD '<generated secret>';`
4. In Vercel, set `DATABASE_URL` for Preview and Production to the connection string for
   `scoreup_app` (same host, user `scoreup_app`, that password, `sslmode=require`).

The app role can only read and insert events and manage rate counters (D-033).

## Branches and releases

- Work happens in task branches with a pull request into `main`. CI (`ci`) must pass.
- `main` gets Vercel preview deploys. Production deploys only from `release`, after the
  owner's `APPROVED DEPLOY`.
