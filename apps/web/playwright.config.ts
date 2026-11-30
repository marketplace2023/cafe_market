import { defineConfig, devices } from "@playwright/test"
export default defineConfig({
  testDir: "./tests",
  globalTeardown: "./tests/cleanup.ts",
  fullyParallel: true,
  timeout: 45000,
  use: { baseURL: "http://localhost:5173", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile",
      use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" },
    },
  ],
  webServer: [
    {
      command: "npm run dev --workspace api",
      cwd: "../..",
      url: "http://localhost:4001/api/health",
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "npm run dev -- --host 127.0.0.1 --port 5173 --strictPort",
      url: "http://localhost:5173",
      reuseExistingServer: !process.env.CI,
    },
  ],
})
