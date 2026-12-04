import { defineConfig, devices } from "@playwright/test";

/**
 * Three suites over the same user flows:
 *  - mocked: the exported site (out/) with every gateway call stubbed by page.route. Fast, no backend;
 *    this is what CI runs. Needs `npm run build` first.
 *  - demo:   the same exported site in demo mode (lib/data/demo), every gateway request refused. Also CI.
 *  - stack:  the real thing. Expects the Spring stack on :8765 (scripts/start-all.ps1) and the
 *    frontend at E2E_BASE_URL (default: the dev server on :3000). Creates e2e_* accounts.
 */
const MOCKED_PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { ...devices["Desktop Chrome"], trace: "retain-on-failure" },
  projects: [
    {
      name: "mocked",
      testDir: "e2e/mocked",
      use: { baseURL: `http://localhost:${MOCKED_PORT}` },
    },
    {
      // Demo mode on the same exported site: the in-browser backend, with the gateway blocked
      name: "demo",
      testDir: "e2e/demo",
      use: { baseURL: `http://localhost:${MOCKED_PORT}` },
    },
    {
      name: "stack",
      testDir: "e2e/stack",
      use: { baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000" },
      teardown: "stack-cleanup",
    },
    { name: "stack-cleanup", testDir: "e2e/stack", testMatch: /cleanup\.teardown\.ts/ },
  ],
  webServer: process.env.E2E_SKIP_SERVER
    ? undefined
    : {
        command: `node e2e/serve-out.mjs ${MOCKED_PORT}`,
        url: `http://localhost:${MOCKED_PORT}/`,
        reuseExistingServer: !process.env.CI,
      },
});
