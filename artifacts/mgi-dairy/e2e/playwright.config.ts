import { defineConfig, devices } from "@playwright/test";

// Never point this suite at a published app: it creates and deletes test data.
const baseURL = process.env.GUIDE_E2E_BASE_URL ||
  (process.env.REPLIT_EXPO_DEV_DOMAIN ? `https://${process.env.REPLIT_EXPO_DEV_DOMAIN}` : "");
if (!baseURL) throw new Error("Set GUIDE_E2E_BASE_URL to the running development Expo web app.");
const host = new URL(baseURL).hostname;
if (!(host === "localhost" || host === "127.0.0.1" || host.endsWith(".replit.dev"))) {
  throw new Error("Guide E2E only permits localhost or a replit.dev development host.");
}
if (!process.env.CLERK_SECRET_KEY?.startsWith("sk_test_") ||
    !process.env.CLERK_PUBLISHABLE_KEY?.startsWith("pk_test_")) {
  throw new Error("Guide E2E requires Clerk DEVELOPMENT keys; live keys are forbidden.");
}

export default defineConfig({
  testDir: ".",
  outputDir: "../../../generated-artifacts/guide-history-e2e",
  timeout: 240_000,
  expect: { timeout: 20_000 },
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    actionTimeout: 20_000,
    navigationTimeout: 30_000,
    baseURL,
    ...devices["Desktop Chrome"],
    viewport: { width: 430, height: 1000 },
    // No traces/storageState: they could contain Clerk sessions and private messages.
    trace: "off",
    screenshot: "off",
    video: "off",
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {},
  },
  projects: [
    { name: "clerk-setup", testMatch: /clerk\.setup\.ts/ },
    { name: "history", testMatch: /history\.spec\.ts/, dependencies: ["clerk-setup"] },
  ],
});
