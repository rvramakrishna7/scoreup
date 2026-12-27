# Operations

Setup, database, previews and releases for ScoreUp. For running the app locally, see the [README](../README.md).

## Environment variables

See [.env.example](../.env.example). Values live only in Vercel and a local `.env.local`.

## Database

- Local dev, tests and CI use in-memory Postgres (PGlite): `DATABASE_URL=pglite://memory`.
  Migrations from `drizzle/` apply on start. PGlite is refused on Vercel.
- Without `DATABASE_URL`, pages still work; the APIs (`/api/events`, `/api/funnel`,
  `/api/health`) answer 503 and log "db not configured".
- Schema: `src/lib/db/schema.ts`. New migration: `npm run db:generate` (additive only in v1).

### Neon setup

1. Create the Neon project in `aws-ap-southeast-1`. Its default branch is the production
   branch; in this project it is named `production` (older Neon projects call it `main`).
2. On your machine, put the owner connection string for `production` in `.env.local` as
   `DATABASE_URL_MIGRATE=...` (never committed), then run `npm run db:migrate`.
   This creates the tables and the app role `scoreup_app` without a login. All pending
   migrations run in one transaction; if it fails, nothing is changed and you can run it again.
3. Give the app role a login and password with `psql`, connected as the owner role to
   `production` (see "psql on Windows" below). Tested on Neon, 2026-12-19:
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
   credentials; never copy production secrets to preview (docs/DECISIONS.md D-043).
5. In Vercel, set `DATABASE_URL` to the `scoreup_app` connection string (`sslmode=require`):
   for **Preview**, the `preview` branch host; for **Production**, the `production` branch host.
   Mark it Sensitive.
   Previews must never write to the production branch.
6. Later migrations: run `npm run db:migrate` against `preview` first, then `production`, before
   the release merge.

The app role can only read and insert events and manage rate counters (docs/DECISIONS.md D-033).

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

Measured on a preview (2026-12-19, one sample each; Vercel `sin1`, Neon
`aws-ap-southeast-1`): cold `ms` 1511, warm `ms` 87. After a password change, on the `main` preview:
cold `ms` 1646, and `/funnel` with "Only my session" showed the tester's clicks at every step. `ms` is the `select 1` round trip measured inside the
function, so a cold page load also adds the function start.

Automated checks on protected previews would need a Vercel "Protection Bypass for
Automation" token kept as a GitHub secret. Not set up.

## Branches and releases

- Work happens in short branches with a pull request into `main`. CI (`ci`) must pass.
- `main` gets Vercel preview deploys. Production deploys only from `release`, through a
  `main` → `release` pull request after the approval `APPROVED DEPLOY` (docs/WORKFLOW.md, gate G4).
- The repository allows squash merges only. A squash merge into `release` leaves `main` and
  `release` with different histories, so the next `main` → `release` pull request conflicts.
  Fix without a force-push: branch from `main`, run `git merge -s ours origin/release` (the
  files stay exactly as on `main`; check that `git rev-parse HEAD^{tree}` equals `main`'s),
  and open the release pull request from that branch (done for v1.0.1, #50).
- Tag each release on `release`: `git tag -a vX.Y.Z <merge commit>` and push the tag.

## Production

- Site: https://scoreup-sure.vercel.app (share links use it, `src/config/site.ts`);
  Vercel's default domain https://scoreup-mauve.vercel.app serves the same deployment.
- After each release: `GET /api/health` returns `{"ok":true,"db":"up"}`; one write
  (`POST /api/events`, 202) and one read (`GET /api/funnel?flow=review&mine=1` with the same
  `x-scoreup-anon` header) count the event.
- Database errors are logged as one masked line, for example
  `health: db error Error: Failed query: select 1 | cause NeonDbError: password authentication failed for user "***"`
  (Vercel > Logs, search "db error"). A 503 with that line means the environment's
  `DATABASE_URL` holds an old password: paste the current `scoreup_app` connection string for
  that environment's Neon branch, then Redeploy.
- Rollback: Vercel > Deployments > the previous production deployment > Instant Rollback.
