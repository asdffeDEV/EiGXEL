import { type BagEvent, CLOSE, DASH, type FxEvent, type Item, type LootEvent, type HealEvent, TILE, ZONES, playerStats, xpForKill, xpToNext } from "@mmo/shared";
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
const listen = <T>(room: Joined, type: string) => { const seen: T[] = []; room.onMessage(type, (event: T) => seen.push(event)); return seen; };
const bagInDb = async (accountId: string) =>
  (await game.t.db.query<{ gold: number; potions: number; items: Item[] }>("select gold, potions, items from characters where account_id = $1", [accountId]))[0]!;
const sword: Item = { id: "sword", slot: "weapon", level: 4, rarity: "good", stats: { atk: 9, haste: 0.05 }, on: false };
const give = (accountId: string, gold: number, items: Item[]) =>
  game.t.db.query("update characters set gold = $2, items = $3::text::jsonb where account_id = $1", [accountId, gold, JSON.stringify(items)]);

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
  const slime = dummy(room, 9999);
  const { fighter } = serverSeat(room);
  fighter.hp = 1;
  room.send("aim", { angle: 0, attacking: true });
  // สไลม์สู้เมื่อโดนตีเท่านั้น ต้องรอให้ฟันโดนก่อนจึงหยุด
  await vi.waitFor(() => expect(slime.hp).toBeLessThan(9999));
  fighter.attacking = false;
  await vi.waitFor(() => expect(me(room).dead).toBe(true), { timeout: 8000 });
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
  await vi.waitFor(() => expect(me(room).hp).toBeLessThan(45));
  await room.leave();
  const again = await game.join(token);
  expect(me(again).hp).toBeLessThan(60);
});

it("เน็ตหลุดกลางทุ่งหยุดฟันทันที และต่อกลับแล้วไม่ฟันเอง", async () => {
  const { room } = await enterField("nari");
  room.send("aim", { angle: 0, attacking: true });
  await vi.waitFor(() => expect(serverSeat(room).fighter.attacking).toBe(true));
  const { fighter } = serverSeat(room);
  room.reconnection.minUptime = 0;
  const back = new Promise<void>((resolve) => room.onReconnect(() => resolve()));
  (field().clients.getById(room.sessionId)!.ref as unknown as { terminate(): void }).terminate();
  await vi.waitFor(() => expect(fighter).toMatchObject({ attacking: false, online: false }));
  await back;
  await vi.waitFor(() => expect(fighter).toMatchObject({ attacking: false, online: true }));
});

it("ใช้สกิลและพุ่งผ่านเครือข่ายได้ ข้อความผิดรูปแบบถูกทิ้ง", async () => {
  const { room, fx } = await enterField("nari", { level: 10 });
  field().combat.monsters.clear();
  for (const message of [null, { slot: 2, angle: 0 }, { slot: 1, angle: NaN }, { slot: "1", angle: 0 }, { slot: 1 }]) room.send("skill", message);
  room.send("move", { seq: 1, dx: 0, dy: 0, dash: "0" });
  room.send("move", { seq: 1, dx: 0, dy: 0, dash: Infinity });
  room.send("skill", { slot: 3, angle: 0 });
  for (let seq = 1; seq <= DASH.ticks; seq++) room.send("move", { seq, dx: 0, dy: 0, dash: 0 });
  await vi.waitFor(() => expect(me(room)).toMatchObject({ x: MEADOW.x + 64, y: MEADOW.y, lastSeq: 4, guarding: true }));
  expect(fx.flatMap((e) => (e.t === "swing" ? [e.skill] : [])).sort()).toEqual([2, 3]);
});

it("ฆ่าแล้วได้ทองและของ ของอยู่ในฐานข้อมูลทันที และคนอื่นไม่เห็นกระเป๋าเรา", async () => {
  const { room, accountId } = await enterField("nari");
  const other = (await enterField("other")).room;
  const [mine, theirs, loot, theirLoot] = [listen<BagEvent>(room, "bag"), listen<BagEvent>(other, "bag"), listen<LootEvent>(room, "loot"), listen<LootEvent>(other, "loot")];
  room.send("sync", {});
  other.send("sync", {});
  await vi.waitFor(() => expect([mine.length, theirs.length]).toEqual([1, 1]));
  expect(mine[0]).toEqual({ gold: 0, potions: 3, items: [], stats: playerStats(1), points: {} });
  const slime = dummy(room, 1);
  const random = vi.spyOn(field().combat as unknown as { random: () => number }, "random").mockReturnValue(0.05);
  room.send("aim", { angle: 0, attacking: true });
  await vi.waitFor(() => expect(loot).toHaveLength(1));
  random.mockRestore();
  room.send("aim", { angle: 0, attacking: false });
  await vi.waitFor(() => expect(mine.at(-1)).toMatchObject({ gold: slime.level, items: [loot[0]!.item] }));
  await vi.waitFor(async () => expect(await bagInDb(accountId)).toEqual({ gold: slime.level, potions: 3, items: [loot[0]!.item] }), { timeout: 1500 });
  expect(theirLoot).toEqual([]);
  expect(theirs.every((bag) => bag.gold === 0)).toBe(true);
  expect(Object.keys(me(other).toJSON())).not.toEqual(expect.arrayContaining(["gold"]));
  expect(JSON.stringify(other.state.toJSON())).not.toMatch(/gold|items|potions/);
});

it("ใส่ของและดื่มยาผ่านข้อความ ค่าพลังเปลี่ยนและเซฟทันที", async () => {
  const { room, accountId, token } = await enterField("nari", { hp: 20 });
  await room.leave();
  await vi.waitFor(() => expect(game.world().seats()).toHaveLength(0));
  await give(accountId, 0, [sword, { ...sword, id: "bow", job: "archer", stats: { atk: 50 } }]);
  const again = await game.join(token);
  const [bags, heals] = [listen<BagEvent>(again, "bag"), listen<HealEvent>(again, "heal")];
  again.send("sync", {});
  again.send("item", { do: "equip", id: "bow" }); // ยังเป็นนักดาบ ต้องไม่ติด
  again.send("item", { do: "equip", id: "sword" });
  await vi.waitFor(() => expect(bags.at(-1)).toMatchObject({ items: [{ id: "sword", on: true }, { id: "bow", on: false }], stats: { atk: playerStats(1).atk + 9, haste: 0.05 } }));
  again.send("item", { do: "drink" });
  await vi.waitFor(() => expect(bags.at(-1)!.potions).toBe(2));
  await vi.waitFor(() => expect(heals).toEqual([{ amount: 48 }]));
  await vi.waitFor(async () => expect(await bagInDb(accountId)).toMatchObject({ potions: 2, items: [{ on: true }, { on: false }] }), { timeout: 1500 });
  // ต่อเน็ตกลับหรือรีเฟรชแล้วขอใหม่ได้เสมอ
  const count = bags.length;
  again.send("sync", {});
  await vi.waitFor(() => expect(bags.length).toBe(count + 1));
  expect(bags.at(-1)).toEqual(bags.at(-2));
});

it("ข้อความของที่ผิดรูปแบบ รหัสที่ไม่มี และส่งรัว ไม่มีผลและไม่ทำให้หลุด", async () => {
  const { room, accountId } = await enterField("nari");
  const bags = listen<BagEvent>(room, "bag");
  room.send("sync", {});
  for (const message of [null, "x", {}, { do: "equip" }, { do: "equip", id: 5 }, { do: "equip", id: "none" }, { do: "sell", id: "x" }, { do: "give", gold: 999 }]) room.send("item", message);
  for (let i = 0; i < 20; i++) room.send("item", { do: "unequip", id: "none" });
  room.send("move", { seq: 1, dx: 1, dy: 0 });
  await vi.waitFor(() => expect(me(room).lastSeq).toBe(1));
  expect(bags).toHaveLength(1);
  expect(await bagInDb(accountId)).toMatchObject({ gold: 0, items: [] });
});

it("ตายแล้วทองลด 5% ครั้งเดียว ของยังครบเมื่อเกิดใหม่ในเมือง", async () => {
  const { room, accountId, token } = await enterField("nari");
  await room.leave();
  await vi.waitFor(() => expect(game.world().seats()).toHaveLength(0));
  await give(accountId, 200, [{ ...sword, on: true }]);
  const again = await game.join(token);
  const loot = listen<LootEvent>(again, "loot");
  again.send("sync", {});
  await die(again);
  const left = closed(again);
  await vi.waitFor(async () => expect(await bagInDb(accountId)).toMatchObject({ gold: 190, items: [{ id: "sword", on: true }] }), { timeout: 1500 });
  expect(await left).toBe(CLOSE.TRAVEL);
  expect(loot).toEqual([{ gold: -10 }]);
  const town = await game.join(token);
  const bags = listen<BagEvent>(town, "bag");
  town.send("sync", {});
  await vi.waitFor(() => expect(bags[0]).toMatchObject({ gold: 190, stats: { atk: playerStats(1).atk + 9 } }));
}, 15_000);

it("เลือกอาชีพในทุ่งไม่ได้", async () => {
  const { room } = await enterField("nari");
  room.send("job", { job: "mage" });
  room.send("move", { seq: 1, dx: 1, dy: 0 });
  await vi.waitFor(() => expect(me(room).lastSeq).toBe(1));
  expect(me(room).job).toBe("");
});

it("นักเวทเลเวล 3 วาร์ป 80 หน่วยในก้าวเดียว ส่งซ้ำทันทีไม่วาร์ปอีก", async () => {
  const { token, accountId } = await game.signUp("nari");
  await game.t.db.query("update characters set zone = 'field', x = $2, y = $3, level = 3, job = 'mage' where account_id = $1", [accountId, MEADOW.x, MEADOW.y]);
  const room = await game.join(token);
  const { fighter } = serverSeat(room);
  field().combat.monsters.clear();
  room.send("move", { seq: 1, dx: 0, dy: 0, dash: 0 });
  await vi.waitFor(() => expect(me(room).lastSeq).toBe(1));
  expect(me(room).x).toBe(MEADOW.x + 80);
  expect(fighter.mana).toBeLessThan(fighter.stats.mana - 15);
  room.send("move", { seq: 2, dx: 0, dy: 0, dash: 0 });
  await vi.waitFor(() => expect(me(room).lastSeq).toBe(2));
  expect(me(room).x).toBe(MEADOW.x + 80);
});
