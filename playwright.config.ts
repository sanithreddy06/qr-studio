import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against a production build:
 *   npm run build && npm run test:e2e
 * Set BASE_URL to test an already-running deployment instead.
 *
 * Locally, the app is connected to a fresh database served over the same
 * HTTP protocol Turso uses (tests/support/hrana-server.mjs), with an auth
 * token, so the dynamic QR tests exercise the real client code path.
 */
const baseURL = process.env.BASE_URL ?? "http://localhost:3200";
const dbPort = 8090;
const dbToken = randomBytes(24).toString("base64url");
const dbFile = path.join(tmpdir(), `qr-studio-e2e-${Date.now()}.db`);

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL, trace: "off", acceptDownloads: true },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1360, height: 900 } } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : [
        {
          command: `node tests/support/hrana-server.mjs --port ${dbPort} --db ${dbFile} --token ${dbToken}`,
          url: `http://127.0.0.1:${dbPort}/health`,
          reuseExistingServer: false,
          timeout: 20_000,
        },
        {
          command: "npx next start -p 3200",
          url: baseURL,
          reuseExistingServer: false,
          timeout: 60_000,
          env: { TURSO_DATABASE_URL: `http://127.0.0.1:${dbPort}`, TURSO_AUTH_TOKEN: dbToken },
        },
      ],
});
