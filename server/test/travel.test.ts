import { CLOSE, GAME_VERSION, ZONES } from "@mmo/shared";
import { afterEach, expect, it, vi } from "vitest";
import { PgCharacterRepo } from "../src/characters/repo.ts";
import { type Joined, useGameServer } from "./gameServer.ts";

const game = useGameServer();
afterEach(() => { vi.restoreAllMocks(); });
const me = (room: Joined) => room.state.players.get(room.sessionId)!;
const closed = (room: Joined) => new Promise<number>((resolve) => room.onLeave((code) => resolve(code)));
/** ข้อความที่มาก่อนการปิด เพราะพร็อกซีของ Render ไม่ส่งสัญญาณปิดต่อ */
const closing = (room: Joined) => new Promise((resolve) => room.onMessage("closing", resolve));
const [toField, tower] = ZONES.town.gates;
const zoneInDb = async () => (await game.t.db.query<{ zone: string }>("select zone from characters order by account_id")).map((r) => r.zone);

async function signUpAt(name: string, zone: string, { x, y }: { x: number; y: number }) {
  const { token, accountId } = await game.signUp(name);
  await game.t.db.query("update characters set zone = $2, x = $3, y = $4 where account_id = $1", [accountId, zone, x, y]);
  return { token, accountId };
}
const atGate = (name: string) => signUpAt(name, "town", { x: toField!.x, y: toField!.y + 24 });
async function travel(room: Joined) {
  const code = closed(room);
  const reason = closing(room);
  room.send("use", {});
  expect(await code).toBe(CLOSE.TRAVEL);
  expect(await reason).toEqual({ code: CLOSE.TRAVEL });
}

it("กด E ที่ประตูเมืองแล้วเข้าใหม่อยู่หน้าประตูฝั่งทุ่ง และกดกลับได้", async () => {
  const { token } = await atGate("nari");
  await travel(await game.join(token));
  expect(await game.enter(token)).toEqual({ zone: "field" });
  const outside = await game.join(token);
  expect(outside.name).toBe("field");
  expect(me(outside)).toMatchObject({ x: toField!.to!.x, y: toField!.to!.y });
  await vi.waitFor(async () => expect(await zoneInDb()).toEqual(["field"]));
  await travel(outside);
  expect((await game.join(token)).name).toBe("town");
});

it("กด E ไกลจากประตู หรือที่หอคอยซึ่งยังปิด ไม่มีผล", async () => {
  const far = await game.join((await game.signUp("far")).token);
  const near = await game.join((await signUpAt("near", "town", { x: tower!.x, y: tower!.y + 16 })).token);
  for (const room of [far, near]) {
    room.send("use", {});
    room.send("move", { seq: 1, dx: 0, dy: 1 });
    await vi.waitFor(() => expect(me(room).lastSeq).toBe(1));
  }
  expect(game.room().seats.size).toBe(2);
});

it("เข้าห้องที่ไม่ตรงกับเซฟถูกปฏิเสธ และตัวที่เล่นอยู่ไม่หลุด", async () => {
  const { token } = await atGate("nari");
  const playing = await game.join(token);
  await game.world().ensureZone("field");
  await expect(game.sdk(token).join("field", { v: GAME_VERSION })).rejects.toMatchObject({ code: CLOSE.WRONG_ZONE });
  expect([...game.room().seats.keys()]).toEqual([playing.sessionId]);
});

it("ปิดเกมทันทีหลังกด E แล้วเข้าใหม่ มีตัวเดียวและอยู่ในทุ่ง", async () => {
  const { token } = await atGate("nari");
  const room = await game.join(token);
  const left = closed(room);
  room.send("use", {});
  void room.leave();
  await left;
  await vi.waitFor(() => expect(game.world().seats()).toHaveLength(0));
  const again = await game.join(token);
  expect(again.name).toBe("field");
  expect(game.world().seats()).toHaveLength(1);
});

it("ล็อกอินซ้อนขณะอยู่ในทุ่ง ตัวเก่าหลุดด้วย REPLACED แต่แท็บที่ต่อเองไม่แย่งที่", async () => {
  const { token } = await signUpAt("nari", "field", ZONES.field.spawn);
  const first = await game.join(token, { tab: "a" });
  await expect(game.join(token, { tab: "b", auto: true })).rejects.toMatchObject({ code: CLOSE.REPLACED });
  const code = closed(first);
  await game.join(token, { tab: "b" });
  expect(await code).toBe(CLOSE.REPLACED);
});

it("แชต จำนวนออนไลน์ และคำสั่งผู้ดูแลใช้ข้ามพื้นที่", async () => {
  const boss = await game.join((await game.signUp("boss")).token);
  const away = await game.join((await signUpAt("away", "field", ZONES.field.spawn)).token);
  const heard: unknown[] = [];
  away.onMessage("chat", (event) => heard.push(event));
  boss.send("chat", { text: "ได้ยินไหม" });
  await vi.waitFor(() => expect(heard).toEqual([{ kind: "player", from: "boss", text: "ได้ยินไหม" }]));
  await vi.waitFor(() => expect([boss.state.online, away.state.online]).toEqual([2, 2]));
  const code = closed(away);
  await new Promise((r) => setTimeout(r, 1050));
  boss.send("chat", { text: "/ban away" });
  expect(await code).toBe(CLOSE.BANNED);
});

it("หลายคนไปทุ่งพร้อมกันได้ห้องเดียว และห้องปิดเมื่อว่าง ส่วนเมืองเปิดตลอด", async () => {
  await vi.waitFor(() => expect(game.room("field")).toBeUndefined());
  const tokens = await Promise.all(["aaa", "bbb", "ccc", "ddd"].map(async (name) => (await signUpAt(name, "field", ZONES.field.spawn)).token));
  const rooms = await Promise.all(tokens.map((token) => game.join(token)));
  expect(new Set(rooms.map((r) => r.roomId)).size).toBe(1);
  await vi.waitFor(() => expect(rooms[0]!.state.players.size).toBe(4));
  await Promise.all(rooms.map((r) => r.leave()));
  await vi.waitFor(() => expect(game.room("field")).toBeUndefined());
  expect(game.room("town")).toBeDefined();
});

it("เซฟในพื้นที่ที่รุ่นนี้ไม่รู้จัก เกิดกลางเมือง", async () => {
  const { token } = await signUpAt("nari", "frostpeak", { x: 400, y: 300 });
  const room = await game.join(token);
  expect(room.name).toBe("town");
  expect(me(room)).toMatchObject(ZONES.town.spawn);
});

it("ข้ามประตู: ของถึงฐานข้อมูลก่อนบอกให้ย้าย และกด E รัวระหว่างรอไม่มีผล", async () => {
  const { token } = await atGate("nari");
  const room = await game.join(token);
  const save = PgCharacterRepo.prototype.save;
  const spy = vi.spyOn(PgCharacterRepo.prototype, "save").mockImplementation(async function (this: PgCharacterRepo, ...args) {
    await new Promise((r) => setTimeout(r, 200));
    return save.apply(this, args);
  });
  const kick = vi.spyOn(game.room(), "kickAccount");
  const seen = new Promise<string[]>((resolve) => room.onMessage("closing", () => resolve(zoneInDb())));
  for (let i = 0; i < 5; i++) room.send("use", {});
  room.send("move", { seq: 1, dx: 0, dy: 1 });
  expect(await seen).toEqual(["field"]);
  expect(spy).toHaveBeenCalledTimes(1);
  expect(kick).toHaveBeenCalledTimes(1);
  spy.mockRestore();
  expect(me(await game.join(token))).toMatchObject({ x: toField!.to!.x, y: toField!.to!.y });
});

it("ฐานข้อมูลค้าง: ข้ามประตูได้ภายใน 4 วินาที และเข้าใหม่อยู่ฝั่งทุ่ง", async () => {
  const { token } = await atGate("nari");
  const room = await game.join(token);
  const save = PgCharacterRepo.prototype.save;
  let release!: () => void;
  const stuck = new Promise<void>((r) => { release = r; });
  vi.spyOn(PgCharacterRepo.prototype, "save").mockImplementation(async function (this: PgCharacterRepo, ...args) { await stuck; return save.apply(this, args); });
  const started = Date.now();
  const reason = closing(room);
  room.send("use", {});
  expect(await reason).toEqual({ code: CLOSE.TRAVEL });
  expect(Date.now() - started).toBeLessThan(4000);
  expect((await game.join(token)).name).toBe("field");
  release();
  await vi.waitFor(async () => expect(await zoneInDb()).toEqual(["field"]));
}, 10_000);
