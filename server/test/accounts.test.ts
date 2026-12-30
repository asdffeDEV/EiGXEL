import { beforeEach, describe, expect, it } from "vitest";
import { TOWN } from "@mmo/shared";
import { Accounts } from "../src/auth/accounts.ts";
import { useTestDb } from "./testDb.ts";

const t = useTestDb();
let accounts: Accounts;
beforeEach(() => { accounts = new Accounts(t.db, "Nari"); });
const PW = "password1";

describe("สมัคร", () => {
  it.each(["ab", "a".repeat(17), "a b c", "<b>x"])("ปฏิเสธชื่อ %s", async (name) => {
    await expect(accounts.register(name, PW)).rejects.toMatchObject({ code: "invalid_input" });
  });

  it("ปฏิเสธรหัสผ่านสั้นหรือยาวเกิน", async () => {
    await expect(accounts.register("nari", "1234567")).rejects.toMatchObject({ code: "invalid_input" });
    await expect(accounts.register("nari", "x".repeat(129))).rejects.toMatchObject({ code: "invalid_input" });
  });

  it("ชื่อไทยใช้ได้ และเกิดที่จุดเกิดในเมือง", async () => {
    const { user, token } = await accounts.register("นักรบ99", PW);
    expect(user).toMatchObject({ username: "นักรบ99", isAdmin: false });
    expect(await accounts.bySession(token)).toMatchObject({ accountId: user.accountId });
    expect(await t.db.query("select zone, x, y from characters")).toEqual([{ zone: "town", ...TOWN.spawn }]);
  });

  it("ตัวพิมพ์เล็กใหญ่ต่างกันนับว่าซ้ำ", async () => {
    await accounts.register("nari", PW);
    await expect(accounts.register("NARI", PW)).rejects.toMatchObject({ code: "name_taken" });
  });

  it.each([
    ["ดำดี", "ด\u0e4d\u0e32ดี"],
    ["น้ำใส", "น\u0e4d\u0e49\u0e32ใส"],
    ["แมวดำ", "เเมวดำ"],
  ])("ชื่อไทยที่หน้าตาเหมือนกันนับว่าซ้ำ: %s", async (first, second) => {
    await accounts.register(first, PW);
    await expect(accounts.register(second, PW)).rejects.toMatchObject({ code: "name_taken" });
  });

  it("สมัครชื่อเดียวกันพร้อมกันสำเร็จแค่คนเดียว", async () => {
    const results = await Promise.allSettled([accounts.register("nari", PW), accounts.register("nari", PW)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.find((r) => r.status === "rejected")).toMatchObject({ reason: { code: "name_taken" } });
  });

  it("ฐานข้อมูลไม่เก็บรหัสผ่านหรือโทเคนดิบ", async () => {
    const { token } = await accounts.register("nari", PW);
    const stored = JSON.stringify([
      await t.db.query("select * from accounts"), await t.db.query("select * from sessions"),
    ]);
    expect(stored).not.toContain(PW);
    expect(stored).not.toContain(token);
  });
});

describe("ล็อกอินและเซสชัน", () => {
  it("ชื่อที่ไม่มีกับรหัสผิดตอบเหมือนกัน", async () => {
    await accounts.register("nari", PW);
    await expect(accounts.login("nobody", PW)).rejects.toMatchObject({ code: "bad_credentials" });
    await expect(accounts.login("nari", "wrongpass")).rejects.toMatchObject({ code: "bad_credentials" });
    expect((await accounts.login("NARI", PW)).user.username).toBe("nari");
  });

  it("ผู้ดูแลดูจากชื่อที่ตั้งค่าไว้", async () => {
    expect((await accounts.register("nari", PW)).user.isAdmin).toBe(true);
  });

  it("เซสชันหมดอายุ ออกจากระบบ หรือไม่มี ใช้ไม่ได้", async () => {
    const { token } = await accounts.register("nari", PW);
    const second = await accounts.login("nari", PW);
    await accounts.logout(second.token);
    expect(await accounts.bySession(second.token)).toBeNull();
    expect(await accounts.bySession(undefined)).toBeNull();
    await t.db.query("update sessions set expires_at = now() - interval '1 second'");
    expect(await accounts.bySession(token)).toBeNull();
  });

  it("เก็บเซสชันล่าสุดไม่เกิน 10 ต่อบัญชี", async () => {
    const { token: first } = await accounts.register("nari", PW);
    const tokens: string[] = [];
    for (let i = 0; i < 10; i++) tokens.push((await accounts.login("nari", PW)).token);
    expect(await t.db.query("select 1 from sessions")).toHaveLength(10);
    expect(await accounts.bySession(first)).toBeNull();
    expect(await accounts.bySession(tokens.at(-1))).not.toBeNull();
  });

  it("โดนแบนแล้วเซสชันเดิมและการล็อกอินใช้ไม่ได้ ปลดแบนแล้วล็อกอินได้", async () => {
    const { token } = await accounts.register("bob", PW);
    await accounts.setBanned("BOB", true);
    expect(await accounts.bySession(token)).toBeNull();
    await expect(accounts.login("bob", PW)).rejects.toMatchObject({ code: "banned" });
    await accounts.setBanned("bob", false);
    expect(await accounts.login("bob", PW)).toBeTruthy();
  });

  it("setMuted เก็บเวลาและยกเลิกได้", async () => {
    const { token } = await accounts.register("bob", PW);
    const until = new Date(Date.now() + 60_000);
    await accounts.setMuted("bob", until);
    expect((await accounts.bySession(token))?.mutedUntil).toEqual(until);
    await accounts.setMuted("bob", null);
    expect((await accounts.bySession(token))?.mutedUntil).toBeNull();
    await expect(accounts.setMuted("nobody", null)).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("รหัสผ่าน", () => {
  it("เปลี่ยนแล้วเซสชันอื่นใช้ไม่ได้ แต่เซสชันปัจจุบันยังใช้ได้", async () => {
    const first = await accounts.register("nari", PW);
    const current = await accounts.login("nari", PW);
    const id = first.user.accountId;
    await expect(accounts.changePassword(id, "wrongpass", "newpassword", current.token)).rejects.toMatchObject({ code: "bad_credentials" });
    await accounts.changePassword(id, PW, "newpassword", current.token);
    expect(await accounts.bySession(first.token)).toBeNull();
    expect(await accounts.bySession(current.token)).not.toBeNull();
    expect(await accounts.login("nari", "newpassword")).toBeTruthy();
  });

  it("รีเซ็ตแล้วเซสชันเดิมหมด และรหัสชั่วคราวล็อกอินได้", async () => {
    const { token, user } = await accounts.register("bob", PW);
    const reset = await accounts.resetPassword("bob");
    expect(reset.accountId).toBe(user.accountId);
    expect(await accounts.bySession(token)).toBeNull();
    await expect(accounts.login("bob", PW)).rejects.toMatchObject({ code: "bad_credentials" });
    expect(await accounts.login("bob", reset.password)).toBeTruthy();
  });
});
