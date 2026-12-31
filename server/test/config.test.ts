import { expect, it } from "vitest";
import { loadConfig } from "../src/config.ts";

it("ค่าเริ่มต้นตอน dev", () => {
  expect(loadConfig({})).toEqual({ port: 2567, production: false, databaseUrl: undefined, adminUsername: undefined });
});

it("production ต้องมี DATABASE_URL", () => {
  expect(() => loadConfig({ NODE_ENV: "production" })).toThrow("DATABASE_URL");
});

it("ห้ามใช้ฐานข้อมูลจริงในเครื่องพัฒนา", () => {
  expect(() => loadConfig({ DATABASE_URL: "postgres://x" })).toThrow("ห้ามใช้ฐานข้อมูลจริง");
});

it("production อ่านค่าครบ", () => {
  expect(loadConfig({ NODE_ENV: "production", DATABASE_URL: "postgres://x", PORT: "10000", ADMIN_USERNAME: " nari " }))
    .toEqual({ port: 10000, production: true, databaseUrl: "postgres://x", adminUsername: "nari" });
});

it("ทองเริ่มต้นสำหรับเทสต์ใช้ได้เฉพาะนอกเกมจริง และต้องเป็นจำนวนเต็ม", () => {
  expect(loadConfig({ E2E_START_GOLD: "200" }).startGold).toBe(200);
  expect(loadConfig({ E2E_START_GOLD: "1; drop table accounts" }).startGold).toBeUndefined();
  expect(loadConfig({ NODE_ENV: "production", DATABASE_URL: "postgres://x", E2E_START_GOLD: "200" }).startGold).toBeUndefined();
});
