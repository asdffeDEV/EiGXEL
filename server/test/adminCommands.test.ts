import { beforeEach, expect, it, vi } from "vitest";
import { Accounts } from "../src/auth/accounts.ts";
import { runAdminCommand } from "../src/chat/adminCommands.ts";
import { parseCommand } from "../src/chat/chat.ts";
import { useTestDb } from "./testDb.ts";

const t = useTestDb();
let run: (text: string) => Promise<string>;
const reclass = vi.fn((name: string) => name !== "ghost");
const giveXp = vi.fn((name: string, _amount: number) => name === "ghost" ? undefined : name === "maxed" ? "full" as const : 3);
let kick: ReturnType<typeof vi.fn<(accountId: string, code: number) => void>>;
beforeEach(async () => {
  const accounts = new Accounts(t.db, "boss");
  const { user } = await accounts.register("boss", "password1");
  kick = vi.fn();
  reclass.mockClear();
  giveXp.mockClear();
  run = (text) => runAdminCommand(parseCommand(text)!, { accounts, actor: user, kick, setMuted: vi.fn(), reclass, giveXp });
});

it.each(["/ban BOSS", "/resetpw boss", "/mute boss"])("ใช้กับตัวเองไม่ได้: %s", async (text) => {
  expect(await run(text)).toBe("ใช้คำสั่งนี้กับตัวเองไม่ได้");
  expect(kick).not.toHaveBeenCalled();
});

it("ชื่อที่ไม่มี", async () => expect(await run("/ban nobody")).toBe("ไม่พบผู้เล่นนี้"));

it.each(["/dance", "/ban", "/mute bob abc", "/mute bob 0", "/mute bob 99999999999"])("ใช้ผิดได้คำแนะนำ: %s", async (text) => {
  expect(await run(text)).toContain("/mute ชื่อ [นาที]");
});

it("/giveexp และ /reclass ใช้กับตัวเองได้", async () => {
  expect(await run("/giveexp boss 410")).toBe("ให้ EXP 410 กับ boss แล้ว ตอนนี้เลเวล 3");
  expect(giveXp).toHaveBeenCalledWith("boss", 410);
  expect(await run("/reclass boss")).toBe("boss เลือกอาชีพใหม่ได้แล้ว");
  expect(reclass).toHaveBeenCalledWith("boss");
});

it("/giveexp คนที่ไม่ออนไลน์ และคนที่เลเวลเต็ม", async () => {
  expect(await run("/giveexp ghost 10")).toBe("ไม่พบผู้เล่นออนไลน์ชื่อนี้");
  expect(await run("/reclass ghost")).toBe("ไม่พบผู้เล่นออนไลน์ชื่อนี้");
  expect(await run("/giveexp maxed 10")).toBe("maxed เลเวลเต็มแล้ว");
});

it.each(["0", "-5", "1.5", "abc", "100001", "1e3", "0x10", ""])("/giveexp จำนวนผิด: %s", async (amount) => {
  expect(await run(`/giveexp nari ${amount}`)).toContain("/giveexp ชื่อ จำนวน");
  expect(giveXp).not.toHaveBeenCalled();
});
