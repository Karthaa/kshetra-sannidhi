import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL || "http://localhost:3000";

/** Every support setting, blank. Each test server starts from this so that none is inherited. */
const supportEnv = {
  SUPPORT_UPI_ID: "",
  SUPPORT_UPI_NAME: "",
  SUPPORT_BANK_ENABLED: "",
  SUPPORT_BANK_HOLDER: "",
  SUPPORT_BANK_ACCOUNT: "",
  SUPPORT_BANK_IFSC: "",
  SUPPORT_BANK_NAME: "",
  SUPPORT_BANK_BRANCH: "",
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL, trace: "off" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1360, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  // Build first (`npm run build`); the tests run against the production server.
  webServer: [
    { command: "npm run start", url: `${baseURL}/en`, reuseExistingServer: true, timeout: 60_000 },
    // The support page reads its payment details from the server's environment, so its two states are
    // tested on two more copies of the same build. Every value is set here, so nothing in .env.local
    // can leak into a test, and the payment details are made up.
    {
      command: "npx next start -p 3101",
      url: "http://localhost:3101/en/support",
      reuseExistingServer: true,
      timeout: 60_000,
      env: { ...supportEnv, SUPPORT_UPI_ID: "", SUPPORT_UPI_NAME: "", SUPPORT_BANK_ENABLED: "" },
    },
    {
      command: "npx next start -p 3102",
      url: "http://localhost:3102/en/support",
      reuseExistingServer: true,
      timeout: 60_000,
      env: {
        ...supportEnv,
        SUPPORT_UPI_ID: "kshetra.test@invalid",
        SUPPORT_UPI_NAME: "Test Payee",
        SUPPORT_BANK_ENABLED: "true",
        SUPPORT_BANK_HOLDER: "Test Holder",
        SUPPORT_BANK_ACCOUNT: "000000000000",
        SUPPORT_BANK_IFSC: "TEST0000000",
        SUPPORT_BANK_NAME: "Test Bank",
        SUPPORT_BANK_BRANCH: "Testville",
      },
    },
    // Bank transfer details switched on, no UPI address: what the page shows until UPI is configured.
    {
      command: "npx next start -p 3103",
      url: "http://localhost:3103/en/support",
      reuseExistingServer: true,
      timeout: 60_000,
      env: {
        ...supportEnv,
        SUPPORT_BANK_ENABLED: "true",
        SUPPORT_BANK_HOLDER: "Test Holder",
        SUPPORT_BANK_ACCOUNT: "000000000000",
        SUPPORT_BANK_IFSC: "TEST0000000",
        SUPPORT_BANK_NAME: "Test Bank",
        SUPPORT_BANK_BRANCH: "Testville",
      },
    },
  ],
});
