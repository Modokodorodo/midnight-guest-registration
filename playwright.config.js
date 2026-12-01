import { defineConfig, devices } from "@playwright/test";
const local = process.env.CHROMIUM_PATH;
const chrome = {
  browserName: "chromium",
  launchOptions: local ? { executablePath: local } : {},
};
export default defineConfig({
  testDir: "./survey/tests/browser",
  timeout: 60000,
  use: { baseURL: "http://127.0.0.1:4173", reducedMotion: "reduce" },
  projects: [
    {
      name: "desktop",
      use: { ...chrome, viewport: { width: 1440, height: 960 } },
    },
    {
      name: "android",
      use: { ...devices["Pixel 7"], ...chrome, colorScheme: "dark" },
    },
    {
      name: "small",
      use: { ...chrome, viewport: { width: 375, height: 667 } },
    },
    {
      name: "tablet",
      use: { ...chrome, viewport: { width: 768, height: 1024 } },
    },
    { name: "webkit", use: { ...devices["iPhone 13"], browserName: "webkit" } },
  ],
  webServer: {
    command: "python3 -m http.server 4173 --bind 127.0.0.1 --directory dist",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
  },
});
