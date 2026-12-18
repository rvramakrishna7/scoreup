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
- Without `DATABASE_URL`, pages still work; from T-008 the APIs (`/api/events`,
  `/api/funnel`, `/api/health`) answer 503.
- Schema: `src/lib/db/schema.ts`. New migration: `npm run db:generate` (additive only in v1).

### Neon setup (owner, O-9)

1. Create the Neon project in `aws-ap-southeast-1`. Its default branch `main` is production.
2. On your machine, put the owner connection string for `main` in `.env.local` as
   `DATABASE_URL_MIGRATE=...` (never committed), then run `npm run db:migrate`.
   This creates the tables and the app role `scoreup_app` without a login. All pending
   migrations run in one transaction; if it fails, nothing is changed and you can run it again.
3. Give the app role a login with `psql`, connected as the owner role to `main`:
   `ALTER ROLE scoreup_app LOGIN;` then `\password scoreup_app` and enter a long generated
   password. `psql` sends it hashed, so it is not saved as plain text in any query history.
   Do not run `ALTER ROLE ... PASSWORD '...'` in the Neon SQL editor.
4. Create the Neon branch `preview` from `main`. It copies the tables and the role.
5. In Vercel, set `DATABASE_URL` to the `scoreup_app` connection string (`sslmode=require`):
   for **Preview**, the `preview` branch host; for **Production**, the `main` branch host.
   Previews must never write to the production branch.
6. Later migrations: run `npm run db:migrate` against `preview` first, then `main`, before
   the release merge.

The app role can only read and insert events and manage rate counters (D-033).

## Branches and releases

- Work happens in task branches with a pull request into `main`. CI (`ci`) must pass.
- `main` gets Vercel preview deploys. Production deploys only from `release`, after the
  owner's `APPROVED DEPLOY`.
