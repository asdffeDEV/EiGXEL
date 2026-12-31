import { CLOSE, GAME_VERSION, type ChatEvent } from "@mmo/shared";
import { afterEach, expect, it, vi } from "vitest";
import { cleanChat, parseCommand } from "../src/chat/chat.ts";
import { type Joined, useGameServer } from "./gameServer.ts";

const game = useGameServer();
afterEach(() => { vi.restoreAllMocks(); });

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function enter(name: string) {
  const { token, accountId } = await game.signUp(name);
  const room = await game.join(token);
  const events: ChatEvent[] = [];
  room.onMessage("chat", (e: ChatEvent) => { events.push(e); });
  return { room, events, token, accountId, say: (text: unknown) => room.send("chat", { text }) };
}
const closed = (room: Joined) => new Promise<number>((resolve) => room.onLeave((code) => resolve(code)));
const texts = (events: ChatEvent[]) => events.map((e) => e.text);

it("cleanChat ตัดช่องว่าง อักขระควบคุม และจำกัดความยาว", () => {
  expect(cleanChat("  สวัสดี\u0000\n ")).toBe("สวัสดี");
  expect(cleanChat("ก".repeat(200))).toHaveLength(200);
  expect(cleanChat("ก".repeat(201))).toBeNull();
  expect(cleanChat("   ")).toBeNull();
  expect(cleanChat(5)).toBeNull();
});

it("parseCommand แยกคำสั่ง", () => {
  expect(parseCommand("/mute  bob 5")).toEqual({ name: "mute", args: ["bob", "5"] });
  expect(parseCommand("สวัสดี /mute")).toBeNull();
});

it("ทุกคนเห็นข้อความพร้อมชื่อผู้ส่ง", async () => {
  const [a, b] = [await enter("aaa"), await enter("bbb")];
  a.say("สวัสดี");
  const expected = { kind: "player", from: "aaa", text: "สวัสดี" };
  await vi.waitFor(() => { expect(a.events).toEqual([expected]); expect(b.events).toEqual([expected]); });
});

it("ส่งถี่เกิน 1 ข้อความต่อวินาทีถูกกัน", async () => {
  const [a, b] = [await enter("aaa"), await enter("bbb")];
  a.say("หนึ่ง");
  a.say("สอง");
  await vi.waitFor(() => expect(a.events.at(-1)?.kind).toBe("system"));
  expect(texts(b.events)).toEqual(["หนึ่ง"]);
  await pause(1050);
  a.say("สาม");
  await vi.waitFor(() => expect(texts(b.events)).toEqual(["หนึ่ง", "สาม"]));
});

it("ผู้เล่นทั่วไปใช้คำสั่งไม่ได้ และข้อความ / ไม่ถูกกระจาย", async () => {
  const [a, b] = [await enter("aaa"), await enter("bbb")];
  a.say("/ban bbb");
  await vi.waitFor(() => expect(texts(a.events)).toEqual(["ไม่มีสิทธิ์ใช้คำสั่งนี้"]));
  expect(b.events).toEqual([]);
  expect(await game.services.accounts.bySession(b.token)).not.toBeNull();
});

it("mute มีผลทันที บอกเวลาที่เหลือ และ unmute ได้", async () => {
  const [boss, b] = [await enter("boss"), await enter("bbb")];
  boss.say("/mute BBB 5");
  await vi.waitFor(() => expect(boss.events).toHaveLength(1));
  b.say("ได้ยินไหม");
  await vi.waitFor(() => expect(b.events.at(-1)?.text).toContain("5 นาที"));
  expect(boss.events).toHaveLength(1);
  await pause(1050);
  boss.say("/unmute bbb");
  await vi.waitFor(() => expect(boss.events).toHaveLength(2));
  b.say("กลับมาแล้ว");
  await vi.waitFor(() => expect(texts(boss.events)).toContain("กลับมาแล้ว"));
});

it("ban เตะด้วยรหัส BANNED และเข้าไม่ได้อีก", async () => {
  const [boss, b] = [await enter("boss"), await enter("bbb")];
  const code = closed(b.room);
  boss.say("/ban bbb");
  expect(await code).toBe(CLOSE.BANNED);
  await expect(game.services.accounts.login("bbb", "password1")).rejects.toMatchObject({ code: "banned" });
  await expect(game.sdk(b.token).join("town", { v: GAME_VERSION })).rejects.toThrow();
});

it("resetpw ให้รหัสเฉพาะผู้ดูแล เตะเซสชันเดิม และไม่ลง log", async () => {
  const logs = (["log", "info", "warn", "error"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
  const [boss, b, c] = [await enter("boss"), await enter("bbb"), await enter("ccc")];
  const code = closed(b.room);
  boss.say("/resetpw bbb");
  expect(await code).toBe(CLOSE.REPLACED);
  await vi.waitFor(() => expect(boss.events).toHaveLength(1));
  const password = boss.events[0]!.text.match(/: (\S+)$/)![1]!;
  expect(await game.services.accounts.login("bbb", password)).toBeTruthy();
  expect(c.events).toEqual([]);
  expect(JSON.stringify(logs.map((l) => l.mock.calls))).not.toContain(password);
});
