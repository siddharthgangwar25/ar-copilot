import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";

if (existsSync(".env.local")) loadEnvFile(".env.local");
if (process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321") {
  throw new Error(
    "Browser tests require the local Supabase stack at 127.0.0.1:54321.",
  );
}

const baseURL = "http://127.0.0.1:3100";

export default defineConfig({
  testDir: "./tests/e2e",
  forbidOnly: !!process.env.CI,
  use: { baseURL, browserName: "chromium", trace: "retain-on-failure" },
  webServer: {
    env: { AR_AI_PROVIDER: "mock" },
    command: "npm run start -- --port 3100",
    url: baseURL,
    reuseExistingServer: false,
  },
});
