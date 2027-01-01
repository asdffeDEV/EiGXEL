import { inspect } from "node:util";
import { CloseCode } from "@colyseus/core";
import { type BagEvent, type ChatEvent, CLOSE, GAME_VERSION, IDLE_MS, type Item, TOWN, playerStats } from "@mmo/shared";
import { expect, it, vi } from "vitest";
import { type Joined, useGameServer } from "./gameServer.ts";

const game = useGameServer();
const me = (room: Joined) => room.state.players.get(room.sessionId)!;
const closed = (room: Joined) => new Promise<number>((resolve) => room.onLeave((code) => resolve(code)));
const cutNetwork = (sessionId: string) =>
  (game.room().clients.getById(sessionId)!.ref as unknown as { terminate(): void }).terminate();
const walk = (room: Joined, steps: number, from = 1) => {
  for (let i = 0; i < steps; i++) room.send("move", { seq: from + i, dx: 1, dy: 0 });
};

it("ไม่มีเซสชันเข้าห้องไม่ได้", async () => {
  await expect(game.sdk().join("town")).rejects.toMatchObject({ code: 401 });
  await expect(game.sdk("fake").join("town")).rejects.toThrow();
});

it("ไคลเอนต์สร้างเมืองซ้ำไม่ได้", async () => {
  const { token } = await game.signUp("nari");
  await expect(game.sdk(token).create("town")).rejects.toThrow();
  await expect(game.sdk(token).joinOrCreate("town")).rejects.toThrow();
});

it("ผู้เล่นสองคนเห็นกัน และเห็นตอนอีกคนออก", async () => {
  const a = await game.join((await game.signUp("aaa")).token);
  const b = await game.join((await game.signUp("bbb")).token);
  await vi.waitFor(() => expect([...a.state.players.values()].map((p) => p.name).sort()).toEqual(["aaa", "bbb"]));
  await b.leave();
  await vi.waitFor(() => expect(a.state.players.size).toBe(1));
});

it("เดิน 5 ก้าวไปขวาได้ 20 พิกเซลและยืนยัน seq", async () => {
  const room = await game.join((await game.signUp("nari")).token);
  walk(room, 5);
  await vi.waitFor(() => expect(me(room)).toMatchObject({ x: TOWN.spawn.x + 20, y: TOWN.spawn.y, lastSeq: 5, facing: "right" }));
});

it("ข้อความผิดรูปแบบไม่มีผลและไม่หลุด", async () => {
  const room = await game.join((await game.signUp("nari")).token);
  const bad: unknown[] = [{ seq: 1, dx: 999, dy: 0 }, { x: 0, y: 0 }, null, "x", { seq: NaN, dx: 1, dy: 0 }];
  for (const message of bad) room.send("move", message);
  room.send("teleport", { x: 1, y: 1 });
  walk(room, 1);
  await vi.waitFor(() => expect(me(room).lastSeq).toBe(1));
  expect(me(room).x).toBe(TOWN.spawn.x + 4);
});

it("ออกแล้วกลับมาอยู่ที่เดิม", async () => {
  const { token } = await game.signUp("nari");
  const first = await game.join(token);
  walk(first, 5);
  await vi.waitFor(() => expect(me(first).lastSeq).toBe(5));
  await first.leave();
  const second = await game.join(token);
  expect(me(second).x).toBe(TOWN.spawn.x + 20);
});

it("ตำแหน่งที่เซฟไว้กลายเป็นกำแพงแล้วย้ายไปจุดเกิด", async () => {
  const { token } = await game.signUp("nari");
  await game.t.db.query("update characters set x = 1, y = 1");
  expect(me(await game.join(token))).toMatchObject(TOWN.spawn);
});

it("เข้าซ้อนบัญชีเดิม ตัวเก่าหลุดด้วยรหัส REPLACED และตำแหน่งต่อเนื่อง", async () => {
  const { token } = await game.signUp("nari");
  const first = await game.join(token);
  walk(first, 5);
  await vi.waitFor(() => expect(me(first).lastSeq).toBe(5));
  const code = closed(first);
  const second = await game.join(token);
  expect(await code).toBe(CLOSE.REPLACED);
  expect(second.state.players.size).toBe(1);
  expect(me(second).x).toBe(TOWN.spawn.x + 20);
});

it("เน็ตหลุดแล้วยังเห็นตัวแบบออฟไลน์ และเข้าจากที่อื่นแทนได้ทันที", async () => {
  const watcher = await game.join((await game.signUp("watcher")).token);
  const { token } = await game.signUp("nari");
  const dropped = await game.join(token);
  dropped.reconnection.enabled = false;
  const id = dropped.sessionId;
  cutNetwork(id);
  await vi.waitFor(() => expect(watcher.state.players.get(id)?.online).toBe(false));
  await game.join(token);
  await vi.waitFor(() => {
    expect(watcher.state.players.has(id)).toBe(false);
    expect(watcher.state.players.size).toBe(2);
  });
});

it("แท็บเวอร์ชันเก่าถูกบอกให้โหลดใหม่ โดยไม่เตะที่นั่งเดิม", async () => {
  const { token } = await game.signUp("nari");
  const current = await game.join(token);
  for (const options of [{}, { v: GAME_VERSION - 1 }]) {
    await expect(game.sdk(token).join("town", options)).rejects.toMatchObject({ code: 401 });
  }
  expect([...game.room().seats.keys()]).toEqual([current.sessionId]);
});

it("แท็บเก่าที่ถูกแทนตอนออฟไลน์ ต่อใหม่เองแล้วไม่แย่งที่กลับ แต่ผู้ใช้กดเองได้", async () => {
  const { token } = await game.signUp("nari");
  const old = await game.join(token, { tab: "old" });
  old.reconnection.enabled = false;
  cutNetwork(old.sessionId);
  const current = await game.join(token, { tab: "new" });
  await expect(game.sdk(token).join("town", { v: GAME_VERSION, tab: "old", auto: true })).rejects.toMatchObject({ code: CLOSE.REPLACED });
  expect([...game.room().seats.keys()]).toEqual([current.sessionId]);
  const replaced = closed(current);
  await game.join(token, { tab: "old" });
  expect(await replaced).toBe(CLOSE.REPLACED);
});

it("แท็บรุ่นเก่าที่เพิ่งตื่นหลังอัปเดตเกม ไม่แย่งที่จากแท็บที่กำลังเล่น", async () => {
  const { token } = await game.signUp("nari");
  const current = await game.join(token, { tab: "new" });
  await expect(game.sdk(token).join("town", { tab: "old", auto: true })).rejects.toMatchObject({ code: CLOSE.REPLACED });
  expect([...game.room().seats.keys()]).toEqual([current.sessionId]);
});

it("เซิร์ฟเวอร์อื่นยึดสิทธิ์เซฟไปแล้ว ผู้เล่นฝั่งนี้ถูกตัดด้วยรหัส REPLACED", async () => {
  const { token, accountId } = await game.signUp("nari");
  const room = await game.join(token);
  await game.t.db.query("update characters set save_token = save_token + 1, level = 5");
  const code = closed(room);
  walk(room, 1);
  await vi.waitFor(() => expect(me(room).lastSeq).toBe(1));
  await game.services.saver.flush(accountId);
  expect(await code).toBe(CLOSE.REPLACED);
  expect(await game.t.db.query("select level from characters")).toEqual([{ level: 5 }]);
});

it("แท็บเดิมต่อใหม่เองแทนที่นั่งค้างของตัวเองได้", async () => {
  const { token } = await game.signUp("nari");
  await game.join(token, { tab: "same" });
  const again = await game.join(token, { tab: "same", auto: true });
  expect(again.state.players.size).toBe(1);
});

it("โหลดตัวละครไม่สำเร็จ เข้าไม่ได้ และ log ไม่มีโทเคน", async () => {
  const { token } = await game.signUp("nari");
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  const load = vi.spyOn(game.services.saver, "load").mockRejectedValue(new Error("ฐานข้อมูลหลับ"));
  try {
    await expect(game.sdk(token).join("town", { v: GAME_VERSION })).rejects.toThrow();
    const output = inspect(errors.mock.calls, { depth: 10 });
    expect(output).toContain("ฐานข้อมูลหลับ");
    expect(output).not.toContain(token);
    expect(game.room().seats.size).toBe(0);
  } finally {
    load.mockRestore();
    errors.mockRestore();
  }
});

it("เน็ตหลุดแล้วต่อกลับเป็นตัวเดิม และยังเดินต่อได้", async () => {
  const room = await game.join((await game.signUp("nari")).token);
  room.reconnection.minUptime = 0;
  const back = new Promise<void>((resolve) => room.onReconnect(() => resolve()));
  cutNetwork(room.sessionId);
  await back;
  walk(room, 2);
  await vi.waitFor(() => expect(me(room)).toMatchObject({ online: true, lastSeq: 2 }));
});

it("ปิดหน้าเว็บกลางคันขณะเข้าห้อง ไม่ทิ้งตัวค้างและเซิร์ฟเวอร์ไม่ผิดพลาด", async () => {
  const { token } = await game.signUp("nari");
  const reservation = await fetch(`${game.url}/matchmake/join/town`, {
    method: "POST", headers: { "content-type": "application/json", cookie: `sid=${token}` }, body: JSON.stringify({ v: GAME_VERSION }),
  }).then((r) => r.json()) as { sessionId: string; processId: string; roomId: string };
  const { processId, roomId, sessionId } = reservation;
  const socket = new WebSocket(`${game.url.replace("http", "ws")}/${processId}/${roomId}?sessionId=${sessionId}`);
  await vi.waitFor(() => expect(game.room().seats.has(sessionId)).toBe(true));
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  cutNetwork(sessionId);
  await vi.waitFor(() => expect(game.room().seats.has(sessionId)).toBe(false));
  socket.close();
  expect(errors).not.toHaveBeenCalled();
  errors.mockRestore();
});

it("ไม่มีการกระทำนานเกินกำหนดถูกตัดด้วยรหัส IDLE", async () => {
  const room = await game.join((await game.signUp("nari")).token);
  const code = closed(room);
  game.room().seats.get(room.sessionId)!.lastActive = Date.now() - IDLE_MS - 1;
  expect(await code).toBe(CLOSE.IDLE);
});

it("เมืองเต็มแล้วคนใหม่เข้าไม่ได้ แต่คนที่อยู่แล้วเข้าแทนตัวเองได้", async () => {
  const { token } = await game.signUp("nari");
  await game.join(token);
  const seats = game.room().seats;
  const seat = [...seats.values()][0]!;
  for (let i = 0; i < 39; i++) seats.set(`fake${i}`, { ...seat, user: { ...seat.user, accountId: `fake${i}` }, lastActive: Infinity });
  try {
    await expect(game.sdk((await game.signUp("late")).token).join("town", { v: GAME_VERSION })).rejects.toThrow("เต็ม");
    expect(await game.join(token)).toBeTruthy();
  } finally {
    for (let i = 0; i < 39; i++) seats.delete(`fake${i}`);
  }
});

const saved = async (accountId: string) =>
  (await game.t.db.query<Record<string, unknown>>("select job, level, xp, gold, items from characters where account_id = $1", [accountId]))[0]!;
const armor: Item = { id: "armor", slot: "armor", level: 4, rarity: "good", stats: { def: 9, hp: 30 }, on: true };

it("เลือกอาชีพในเมืองได้ครั้งเดียว ของที่ใส่ยังนับ HP เต็ม และถึงฐานข้อมูลทันที", async () => {
  const { token, accountId } = await game.signUp("nari");
  await game.t.db.query("update characters set level = 5, xp = 7, gold = 90, hp = 200, items = $2::text::jsonb where account_id = $1", [accountId, JSON.stringify([armor])]);
  const room = await game.join(token);
  const bags: BagEvent[] = [];
  room.onMessage("bag", (bag: BagEvent) => bags.push(bag));
  room.send("sync");
  expect(me(room)).toMatchObject({ job: "", maxHp: playerStats(5).hp + 30 });
  for (const bad of [null, {}, "mage", { job: "admin" }, { job: "toString" }, { job: null }]) room.send("job", bad);
  room.send("job", { job: "mage" });
  room.send("job", { job: "archer" });
  const hp = playerStats(5, "mage").hp + 30;
  await vi.waitFor(() => expect(me(room)).toMatchObject({ job: "mage", hp, maxHp: hp, maxMana: playerStats(5, "mage").mana, level: 5 }));
  await vi.waitFor(async () => expect(await saved(accountId)).toEqual({ job: "mage", level: 5, xp: 7, gold: 90, items: [armor] }), { timeout: 1500 });
  await vi.waitFor(() => expect(bags.at(-1)!.stats).toMatchObject({ hp, penetration: 0.1, def: playerStats(5, "mage").def + 9 }));
  await room.leave();
  const again = await game.join(token);
  expect(me(again).job).toBe("mage");
  again.send("job", { job: "archer" });
  walk(again, 1);
  await vi.waitFor(() => expect(me(again).lastSeq).toBe(1));
  expect(me(again).job).toBe("mage");
});

it("/giveexp ให้เลเวลขึ้นหลายขั้นและเซฟทันที /reclass ให้เลือกใหม่ได้ คนธรรมดาใช้ไม่ได้", async () => {
  const [boss, nari] = [await game.signUp("boss"), await game.signUp("nari")];
  const [admin, room] = [await game.join(boss.token), await game.join(nari.token)];
  const heard: Record<"admin" | "nari", string[]> = { admin: [], nari: [] };
  admin.onMessage("chat", ({ text }: ChatEvent) => heard.admin.push(text));
  room.onMessage("chat", ({ text }: ChatEvent) => heard.nari.push(text));
  room.send("chat", { text: "/giveexp nari 410" });
  await vi.waitFor(() => expect(heard.nari).toEqual(["ไม่มีสิทธิ์ใช้คำสั่งนี้"]));
  admin.send("chat", { text: "/giveexp NARI 410" });
  await vi.waitFor(() => expect(heard.admin).toEqual(["ให้ EXP 410 กับ NARI แล้ว ตอนนี้เลเวล 3"]));
  await vi.waitFor(() => expect(heard.nari).toContain("ผู้ดูแลให้ EXP 410"));
  await vi.waitFor(() => expect(me(room)).toMatchObject({ level: 3, xp: 0, hp: playerStats(3).hp }));
  await vi.waitFor(async () => expect(await saved(nari.accountId)).toMatchObject({ level: 3, xp: 0 }), { timeout: 1500 });
  room.send("job", { job: "archer" });
  await vi.waitFor(() => expect(me(room).job).toBe("archer"));
  await new Promise((r) => setTimeout(r, 1000)); // แชตได้วินาทีละครั้ง
  admin.send("chat", { text: "/reclass nari" });
  await vi.waitFor(() => expect(me(room).job).toBe(""));
  await vi.waitFor(async () => expect((await saved(nari.accountId)).job).toBeNull(), { timeout: 1500 });
  room.send("job", { job: "mage" });
  await vi.waitFor(() => expect(me(room)).toMatchObject({ job: "mage", level: 3 }));
});

// ต้องเป็นเทสต์สุดท้าย เพราะปิดเซิร์ฟเวอร์
it("ปิดเซิร์ฟเวอร์แล้วตำแหน่งล่าสุดอยู่ในฐานข้อมูล", async () => {
  const room = await game.join((await game.signUp("nari")).token);
  walk(room, 5);
  await vi.waitFor(() => expect(me(room).lastSeq).toBe(5));
  const reason = new Promise((resolve) => room.onMessage("closing", resolve));
  await game.server.gracefullyShutdown(false);
  expect(await reason).toEqual({ code: CloseCode.SERVER_SHUTDOWN });
  expect(await game.t.db.query("select x from characters")).toEqual([{ x: TOWN.spawn.x + 20 }]);
});
