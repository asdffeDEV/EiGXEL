import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";

const PORT = 2600;

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  use: { baseURL: `http://localhost:${PORT}`, viewport: { width: 1280, height: 720 }, locale: "th-TH", trace: "retain-on-failure" },
  webServer: {
    command: "npm run build && npm start",
    url: `http://localhost:${PORT}/healthz`,
    timeout: 90_000,
    env: { PORT: String(PORT), PGLITE_DIR: mkdtempSync(join(tmpdir(), "mmo-e2e-")), VITE_E2E: "1" },
  },
});
