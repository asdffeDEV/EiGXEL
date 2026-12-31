import { defineConfig } from "vitest/config";

export default defineConfig({
  // เทสต์เซิร์ฟเวอร์แต่ละไฟล์เปิด PGlite ของตัวเอง เปิดพร้อมกันมากเกินไปจะช้าจนหมดเวลา
  test: { maxWorkers: 4, include: ["{shared,server,client}/test/**/*.test.ts"], testTimeout: 20_000, globalSetup: "server/test/globalSetup.ts" },
});
