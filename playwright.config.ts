import { defineConfig, devices } from "@playwright/test";

const port = 3100;

// Runs against the production build (`npm run build` first). Chromium and WebKit
// (closest automated check for iOS Safari, D-025).
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // No retries: a retry hides a flaky test and loses its trace (owner, 2026-12-20).
  retries: 0,
  // Every worker shares one local server; 8 of them slowed a navigation to 0.6 to 2.1 s
  // (B-003). Locally 4 workers; CI keeps Playwright's default.
  workers: process.env.CI ? undefined : 4,
  // Server-bound waits (navigation, first /api/funnel call booting PGlite, event batches)
  // need more than the 5 s default; one global value instead of per-test waits.
  expect: { timeout: 15_000 },
  // Room for a 20 s navigation plus a few 15 s waits, so a failure names the slow step
  // rather than the test timeout.
  timeout: 60_000,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    navigationTimeout: 20_000,
    // Every failure keeps its evidence (B-004): trace and screenshot in test-results/,
    // which CI uploads as the playwright-results artifact when the job fails.
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: {
    command: `npm run start -- -p ${port} -H 127.0.0.1`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !process.env.CI,
    // SPEC section 10: e2e runs against PGlite. Locally an already running server on this
    // port is reused as it is, so start it with DATABASE_URL=pglite://memory or stop it first.
    env: { DATABASE_URL: "pglite://memory" },
    timeout: 120_000,
  },
});
