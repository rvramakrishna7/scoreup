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

1. Create the Neon project in `aws-ap-southeast-1`. Its default branch is the production
   branch; in this project it is named `production` (older Neon projects call it `main`).
2. On your machine, put the owner connection string for `production` in `.env.local` as
   `DATABASE_URL_MIGRATE=...` (never committed), then run `npm run db:migrate`.
   This creates the tables and the app role `scoreup_app` without a login. All pending
   migrations run in one transaction; if it fails, nothing is changed and you can run it again.
3. Give the app role a login and password with `psql`, connected as the owner role to
   `production` (see "psql on Windows" below). Tested by the owner on Neon, 2026-12-19:
   ```
   ALTER ROLE scoreup_app LOGIN;
   \prompt 'pw: ' pw
   ALTER ROLE scoreup_app WITH PASSWORD :'pw';
   \unset pw
   ```
   Use a long generated password that is only for this app. Where it does and does not go:
   - Not in the command line, your shell history or psql history (only `:'pw'` is).
   - `\prompt` shows the password on screen while you type or paste it, so do this with
     no screen sharing or recording, and clear the terminal afterwards.
   - `ALTER ROLE ... PASSWORD` sends it to the server as plain SQL text, so it can appear
     in server-side statement logs. Neon's logging was not checked. If logs are ever
     exposed, rotate the password.
   - Do not type it into the Neon SQL editor.
   - The earlier version of this step used `\password scoreup_app`. It was never tested on
     Neon, and it fails there: Neon only accepts plain-text passwords, and `\password` sends
     a hashed one.
   - The Neon Console cannot reset the password of a role created without one (as
     `scoreup_app` is, by the migration), so use `psql` as above.
4. After step 3, create the Neon branch `preview` from `production`. It copies the tables,
   the role and its password. Then give `scoreup_app` its own password on `preview` (connect
   to the `preview` host, run the same four lines). Each environment has its own
   credentials; never copy production secrets to preview (D-043).
5. In Vercel, set `DATABASE_URL` to the `scoreup_app` connection string (`sslmode=require`):
   for **Preview**, the `preview` branch host; for **Production**, the `production` branch host.
   Mark it Sensitive.
   Previews must never write to the production branch.
6. Later migrations: run `npm run db:migrate` against `preview` first, then `production`, before
   the release merge.

The app role can only read and insert events and manage rate counters (D-033).

### psql on Windows

1. Check whether it is installed (PowerShell):
   `& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' --version` should print `psql (PostgreSQL) 18.x`.
2. If not: `winget install --id PostgreSQL.PostgreSQL.18 --source winget --interactive`.
   In the installer, only "Command Line Tools" is needed; untick the server and the rest.
3. Put it on the PATH for the current window only:
   `$env:Path += ';C:\Program Files\PostgreSQL\18\bin'`
4. Connect to Neon `production` as the owner role without putting the password in the command
   (it would be saved in your PowerShell history). Use the host, database and user from
   the Neon connection details; `psql` then asks for the password:
   `psql "host=<production host> dbname=<database> user=<owner role> sslmode=require"`
5. Run the four lines of step 3 in "Neon setup" (not `\password`, which fails on Neon),
   then `\q`.

### Check a preview (manual)

Previews are behind Vercel Authentication, so open them in your own browser while signed in
to Vercel (`curl` gets a 302 to the Vercel login).

- After a merge, check the `main` preview:
  `https://scoreup-git-main-rvramakrishna7s-projects.vercel.app`. A task branch URL keeps
  pointing at that branch's last deployment.
- Vercel env var changes apply only to new deployments. After changing `DATABASE_URL`,
  redeploy (Vercel > Deployments > Redeploy) before checking. An old deployment keeps the
  old value and can answer `"db":"down"`.

1. Open `<preview URL>/api/health` after
   the preview has been idle for a few minutes. Expect `{"ok":true,"db":"up","ms":...}`.
   The first call includes the Neon and function cold start.
2. Refresh right away. `ms` is now the warm database round trip.
3. `/funnel` should show real counts (not the error note) and "Only my session" your clicks.
   This proves the app role can insert and read events, which `select 1` does not.

Measured on the T-012 preview (owner, 2026-12-19, one sample each; Vercel `sin1`, Neon
`aws-ap-southeast-1`): cold `ms` 1511, warm `ms` 87. After the preview password change, on the `main` preview:
cold `ms` 1646, and `/funnel` "First visit" with "Only my session" showed the owner's clicks
at every step. `ms` is the `select 1` round trip measured inside the
function, so a cold page load also adds the function start.

Automated checks on protected previews would need a Vercel "Protection Bypass for
Automation" token kept as a GitHub secret. Not set up; it needs the owner's yes first.

## Branches and releases

- Work happens in task branches with a pull request into `main`. CI (`ci`) must pass.
- `main` gets Vercel preview deploys. Production deploys only from `release`, after the
  owner's `APPROVED DEPLOY`.
