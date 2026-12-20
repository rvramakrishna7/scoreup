import { defineConfig, devices } from "@playwright/test";

const port = 3100;

// Runs against the production build (`npm run build` first). Chromium and WebKit
// (closest automated check for iOS Safari, D-025).
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${port}`,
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
