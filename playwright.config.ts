import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";

const PORT = 2600;

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  fullyParallel: true,
  workers: 2,
  expect: { timeout: 20_000 }, // เบราว์เซอร์ทดสอบวาดภาพด้วย CPU จึงเริ่มช้า
  use: { actionTimeout: 10_000, baseURL: `http://localhost:${PORT}`, viewport: { width: 800, height: 600 }, locale: "th-TH", trace: "retain-on-failure",
    // เครื่อง dev ใช้การ์ดจอวาดได้ เทสต์จึงเร็วขึ้นมาก ส่วน GitHub Actions ไม่มีการ์ดจอ
    launchOptions: process.platform === "win32" ? { args: ["--use-angle=d3d11", "--enable-gpu"] } : {} },
  webServer: {
    command: "npm run build && npm start",
    url: `http://localhost:${PORT}/healthz`,
    timeout: 90_000,
    env: { PORT: String(PORT), PGLITE_DIR: mkdtempSync(join(tmpdir(), "mmo-e2e-")), VITE_E2E: "1", E2E_START_GOLD: "200", ADMIN_USERNAME: "awakener" },
  },
});
