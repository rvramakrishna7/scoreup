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

## Branches and releases

- Work happens in task branches with a pull request into `main`. CI (`ci`) must pass.
- `main` gets Vercel preview deploys. Production deploys only from `release`, after the
  owner's `APPROVED DEPLOY`.
