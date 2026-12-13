import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "apps/api",
  testMatch: "public.spec.ts",
  workers: 1,
  use: { baseURL: "http://localhost:3100" },
  webServer: {
    command: "pnpm --filter @evently/web exec vite preview --port 3100 --strictPort",
    url: "http://localhost:3100/healthz",
    env: { API_ORIGIN: "http://127.0.0.1:4100" },
  },
});
