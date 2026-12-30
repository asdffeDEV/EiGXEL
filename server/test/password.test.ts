import { expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../src/auth/password.ts";

it("ใช้ค่าความยากของเกมจริง salt ไม่ซ้ำ และตรวจรหัสได้ถูก", async () => {
  const [a, b] = await Promise.all([hashPassword("password1"), hashPassword("password1")]);
  expect(a).toMatch(/^scrypt\$32768\$8\$3\$/);
  expect(a).not.toBe(b);
  expect(await verifyPassword("password1", a)).toBe(true);
  expect(await verifyPassword("password2", a)).toBe(false);
});
