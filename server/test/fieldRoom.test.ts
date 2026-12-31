import { CLOSE, type FxEvent, TILE, ZONES, playerStats, xpForKill, xpToNext } from "@mmo/shared";
import { expect, it, vi } from "vitest";
import { type Joined, useGameServer } from "./gameServer.ts";

const game = useGameServer();
const me = (room: Joined) => room.state.players.get(room.sessionId)!;
const closed = (room: Joined) => new Promise<number>((resolve) => room.onLeave((code) => resolve(code)));
const character = async (accountId: string) =>
  (await game.t.db.query<Record<string, unknown>>("select zone, level, xp, hp from characters where account_id = $1", [accountId]))[0]!;
const field = () => game.room("field");
const serverSeat = (room: Joined) => field().seats.get(room.sessionId)!;
/** กลางทุ่งสไลม์ ห่างจากเขตปลอดภัย */
const MEADOW = { x: 35 * TILE + 8, y: 16 * TILE + 8 };

async function enterField(name: string, columns: { level?: number; xp?: number; hp?: number } = {}) {
  const { token, accountId } = await game.signUp(name);
  await game.t.db.query("update characters set zone = 'field', x = $2, y = $3, level = $4, xp = $5, hp = $6 where account_id = $1",
    [accountId, MEADOW.x, MEADOW.y, columns.level ?? 1, columns.xp ?? 0, columns.hp ?? null]);
  const room = await game.join(token);
  const fx: FxEvent[] = [];
  room.onMessage("fx", (events: FxEvent[]) => fx.push(...events));
  return { token, accountId, room, fx };
}
/** วางสไลม์หนึ่งตัวไว้ข้างผู้เล่น ที่เหลือเอาออก */
function dummy(room: Joined, hp: number) {
  const { monsters } = field().combat;
  const slime = [...monsters.values()].find((m) => m.kind === "slime")!;
  monsters.clear();
  monsters.set(slime.id, slime);
  const { fighter } = serverSeat(room);
  Object.assign(slime, { x: fighter.x + 15, y: fighter.y, hp });
  return slime;
}

it("เข้าทุ่งเห็นมอนสเตอร์ครบ และเห็น HP มานา เลเวลของตัวเอง", async () => {
  const { room } = await enterField("nari", { level: 4, xp: 20, hp: 50 });
  await vi.waitFor(() => expect(room.state.monsters.size).toBe(34));
  expect(me(room)).toMatchObject({ level: 4, xp: 20, maxHp: playerStats(4).hp, maxMana: playerStats(4).mana, dead: false });
  expect(me(room).hp).toBeGreaterThanOrEqual(50);
  expect(me(room).hp).toBeLessThan(80);
});

it("กดฟันค้างแล้วฆ่าสไลม์ ทุกคนเห็นท่า ดาเมจ และความตาย เลเวลใหม่ถึงฐานข้อมูลทันที", async () => {
  const { room, fx, accountId } = await enterField("nari", { xp: xpToNext(1) - 1 });
  const slime = dummy(room, 1);
  const gained = xpForKill(slime.level) - 1;
  room.send("aim", { angle: 0, attacking: true });
  await vi.waitFor(() => expect(fx).toContainEqual({ t: "level", id: room.sessionId, level: 2 }));
  room.send("aim", { angle: 0, attacking: false });
  expect(fx).toContainEqual({ t: "swing", id: room.sessionId, angle: 0 });
  expect(fx).toContainEqual(expect.objectContaining({ t: "hit", from: room.sessionId, to: slime.id }));
  expect(fx).toContainEqual({ t: "die", id: slime.id });
  await vi.waitFor(async () => expect(await character(accountId)).toMatchObject({ zone: "field", level: 2, xp: gained }), { timeout: 2000 });
  await vi.waitFor(() => expect(me(room)).toMatchObject({ level: 2, xp: gained, hp: playerStats(2).hp }));
});

it("ข้อความ aim ผิดรูปแบบถูกทิ้ง", async () => {
  const { room, fx } = await enterField("nari");
  for (const message of [null, "x", {}, { angle: NaN, attacking: true }, { angle: Infinity, attacking: true }, { angle: "0", attacking: true }, { angle: 0, attacking: 1 }]) {
    room.send("aim", message);
  }
  room.send("move", { seq: 1, dx: 1, dy: 0 });
  await vi.waitFor(() => expect(me(room).lastSeq).toBe(1));
  await new Promise((r) => setTimeout(r, 200));
  expect(fx.filter((e) => e.t === "swing")).toEqual([]);
});

/** สไลม์ข้างตัวตีให้ตาย */
async function die(room: Joined) {
  dummy(room, 20);
  serverSeat(room).fighter.hp = 1;
  room.send("aim", { angle: 0, attacking: true });
  await vi.waitFor(() => { serverSeat(room).fighter.attacking = false; expect(me(room).dead).toBe(true); }, { timeout: 4000 });
}

it("ตายแล้วขยับ ฟัน หรือใช้ประตูไม่ได้ และกลับเมืองด้วย HP เต็มหลัง 3 วินาที", async () => {
  const { room, token, fx } = await enterField("nari", { level: 1, xp: 30 });
  await die(room);
  const at = { x: me(room).x, y: me(room).y };
  const before = fx.length;
  room.send("aim", { angle: 0, attacking: true });
  room.send("move", { seq: 1, dx: 1, dy: 0 });
  const left = closed(room);
  await vi.waitFor(() => expect(me(room).lastSeq).toBe(1));
  expect(me(room)).toMatchObject({ ...at, hp: 0 });
  expect(await left).toBe(CLOSE.TRAVEL);
  expect(fx.slice(before).filter((e) => e.t === "swing")).toEqual([]);
  const town = await game.join(token);
  expect(town.name).toBe("town");
  expect(me(town)).toMatchObject({ ...ZONES.town.spawn, hp: playerStats(1).hp, xp: 30, dead: false });
}, 15_000);

it("ตายแล้วปิดเกมทันที เซฟเป็นเมืองและ HP เต็ม", async () => {
  const { room, accountId, token } = await enterField("nari", { xp: 30 });
  await die(room);
  await vi.waitFor(async () => expect(await character(accountId)).toEqual({ zone: "town", level: 1, xp: 30, hp: null }), { timeout: 1500 });
  void room.leave();
  await vi.waitFor(() => expect(game.world().seats()).toHaveLength(0));
  expect((await game.join(token)).name).toBe("town");
}, 15_000);

it("ออกจากทุ่งตอน HP ไม่เต็มแล้วกลับมา HP ไม่เด้งเต็ม", async () => {
  const { room, token } = await enterField("nari");
  field().combat.monsters.clear();
  Object.assign(serverSeat(room).fighter, { hp: 40, lastCombatAt: Date.now() });
  await vi.waitFor(() => expect(me(room).hp).toBe(40));
  await room.leave();
  const again = await game.join(token);
  expect(me(again).hp).toBeLessThan(60);
});

it("เน็ตหลุดกลางทุ่งหยุดฟันทันที", async () => {
  const { room } = await enterField("nari");
  room.send("aim", { angle: 0, attacking: true });
  await vi.waitFor(() => expect(serverSeat(room).fighter.attacking).toBe(true));
  const { fighter } = serverSeat(room);
  (field().clients.getById(room.sessionId)!.ref as unknown as { terminate(): void }).terminate();
  await vi.waitFor(() => expect(fighter).toMatchObject({ attacking: false, online: false }));
});
