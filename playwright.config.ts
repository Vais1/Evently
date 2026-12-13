import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "apps/api",
  testMatch: "*.spec.ts",
  workers: 1,
  timeout: 60000,
  expect: { timeout: 10000 },
  use: { baseURL: "http://localhost:3100" },
  webServer: {
    command: "pnpm --filter @evently/web start",
    url: "http://localhost:3100/healthz",
    env: { PORT: "3100", API_ORIGIN: "http://127.0.0.1:4100" },
  },
});
