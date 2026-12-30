import { beforeEach, expect, it, vi } from "vitest";
import { Accounts } from "../src/auth/accounts.ts";
import { runAdminCommand } from "../src/chat/adminCommands.ts";
import { parseCommand } from "../src/chat/chat.ts";
import { useTestDb } from "./testDb.ts";

const t = useTestDb();
let run: (text: string) => Promise<string>;
let kick: ReturnType<typeof vi.fn<(accountId: string, code: number) => void>>;
beforeEach(async () => {
  const accounts = new Accounts(t.db, "boss");
  const { user } = await accounts.register("boss", "password1");
  kick = vi.fn();
  run = (text) => runAdminCommand(parseCommand(text)!, { accounts, actor: user, kick, setMuted: vi.fn() });
});

it.each(["/ban BOSS", "/resetpw boss", "/mute boss"])("ใช้กับตัวเองไม่ได้: %s", async (text) => {
  expect(await run(text)).toBe("ใช้คำสั่งนี้กับตัวเองไม่ได้");
  expect(kick).not.toHaveBeenCalled();
});

it("ชื่อที่ไม่มี", async () => expect(await run("/ban nobody")).toBe("ไม่พบผู้เล่นนี้"));

it.each(["/dance", "/ban", "/mute bob abc", "/mute bob 0", "/mute bob 99999999999"])("ใช้ผิดได้คำแนะนำ: %s", async (text) => {
  expect(await run(text)).toContain("/mute ชื่อ [นาที]");
});
