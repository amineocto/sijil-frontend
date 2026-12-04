import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { STACK_RUN_DIR } from "./e2e-stack/profiles";

export default defineConfig({
  testDir: "e2e-stack",
  outputDir: join(STACK_RUN_DIR, "results"),
  fullyParallel: false,
  workers: 1,
  forbidOnly: true,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: {
    baseURL: process.env["SIJIL_WEB_URL"] ?? "http://localhost:8082",
    locale: "fr-FR",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "connexion", testMatch: "connexion.setup.ts" },
    {
      name: "pile",
      testMatch: "**/*.stack.ts",
      dependencies: ["connexion"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
