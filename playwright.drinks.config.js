import { defineConfig, devices } from "@playwright/test";
const local = process.env.CHROMIUM_PATH;
const chrome = { browserName: "chromium", launchOptions: local ? { executablePath: local } : {} };
// Eén gedeelde database, dus de tests lopen na elkaar.
export default defineConfig({
  testDir: "./drinks/tests/browser",
  timeout: 45000,
  workers: 1,
  use: { baseURL: "http://127.0.0.1:4174/midnight-guest-registration/", reducedMotion: "reduce" },
  projects: [
    { name: "chromium", use: { ...chrome } },
    { name: "iphone", use: { ...devices["iPhone 13"], browserName: "webkit" }, testMatch: /live\.spec/ },
  ],
  webServer: { command: "node drinks/tests/server.js", url: "http://127.0.0.1:4174/midnight-guest-registration/drinks/", reuseExistingServer: false },
});
