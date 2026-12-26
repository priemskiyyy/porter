import { defineConfig, devices } from "@playwright/test";

import { PORTS } from "porter-integration/shared/endpoints";

const reuseExistingServer = process.env.CI === undefined;

// The servers in Docker must already run: `pnpm test:integration` starts them.
export default defineConfig({
  testDir: "specs",
  outputDir: "../.artifacts/integration-results",
  fullyParallel: false,
  workers: 1,
  forbidOnly: process.env.CI !== undefined,
  timeout: 60_000,
  use: {
    ...devices["Desktop Chrome"],
    baseURL: `http://127.0.0.1:${PORTS.page}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium" }],
  webServer: [
    {
      command: "pnpm backend",
      url: `http://127.0.0.1:${PORTS.backend}/health`,
      reuseExistingServer,
      timeout: 60_000,
    },
    {
      command: "pnpm page",
      url: `http://127.0.0.1:${PORTS.page}`,
      reuseExistingServer,
      timeout: 60_000,
    },
  ],
});
