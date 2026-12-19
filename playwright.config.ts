// Use-case tests (docs/casi-uso): the interface in Chromium, the real backend behind it
// (campanella-e2e, one per worker). See tests/casi-uso/fixtures.ts.
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/casi-uso",
  timeout: 180_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: process.env.CI ? 2 : 3,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:1431",
    viewport: { width: 1300, height: 820 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    // The built app (as in the release), not the dev server: no reloads while a test runs.
    command: "pnpm build && pnpm exec vite preview --port 1431 --strictPort",
    port: 1431,
    reuseExistingServer: !process.env.CI,
  },
});
