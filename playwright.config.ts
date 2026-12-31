import { defineConfig } from "@playwright/test";

// Uses the installed Google Chrome and a separate, empty database folder.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 4,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: { baseURL: "http://localhost:3310", channel: "chrome", viewport: { width: 1280, height: 800 }, actionTimeout: 15_000 },
  webServer: {
    command: "npm run build && npm start -- -p 3310",
    url: "http://localhost:3310",
    timeout: 180_000,
    env: { DATA_DIR: "./.data/browser-tests" },
  },
});
