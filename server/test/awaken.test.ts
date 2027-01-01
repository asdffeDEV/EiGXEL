import { BAG_SIZE, type BagEvent, type ChatEvent, type FxEvent, type Item, type Job, TILE, TOWN, awakenedStats, playerStats, xpToNext } from "@mmo/shared";
import { describe, expect, it, vi } from "vitest";
import { Bag } from "../src/characters/Bag.ts";
import { Fighter } from "../src/combat/Fighter.ts";
import { arena, facingTo, hitsOn, setup, spawn } from "./arena.ts";
import { type Joined, useGameServer } from "./gameServer.ts";

const weapon = (job: Job, on = true): Item => ({ id: `w-${job}`, slot: "weapon", job, level: 5, rarity: "common", stats: { atk: 8 }, on });
const hero = (extra: Partial<ConstructorParameters<typeof Fighter>[0]> = {}, items: Item[] = []) =>
  new Fighter({ id: "p", accountId: "1", x: 0, y: 0, level: 10, xp: 0, hp: 5, mana: 5, job: "sword", ...extra }, new Bag({ gold: 9, potions: 2, items }, () => "x"));

describe("Fighter", () => {
  it("ตื่นพลังได้เฉพาะเลเวล 10 และครั้งเดียวต่อรอบ เลเวลกลับเป็น 1 HP กับมานาเต็ม ของอยู่", () => {
    expect(hero({ level: 9 }).awaken("sword")).toBe(false);
    const me = hero({}, [weapon("sword")]);
    expect([me.awaken("sword"), me.awaken("sword")]).toEqual([true, false]);
    const stats = awakenedStats(1, "sword", { awakens: 1, points: {} });
    expect(me).toMatchObject({ level: 1, xp: 0, awakens: 1, job: "sword", hp: stats.hp, mana: stats.mana });
    expect(me.stats.atk).toBeCloseTo(stats.atk + 8);
    expect([me.bag.gold, me.bag.potions, me.bag.items.length]).toEqual([9, 2, 1]);
    me.gainXp(65);
    expect(me.level).toBe(1);
    me.gainXp(1);
    expect(me).toMatchObject({ level: 2, xp: 0 });
  });

  it("ตอนตายตื่นพลังและใส่แต้มไม่ได้", () => {
    const me = hero({ awakens: 1 });
    me.hurt(999, 0);
    expect([me.awaken("sword"), me.spend("atk"), me.awakens]).toEqual([false, false, 1]);
  });

  it("อาชีพเดิมแต้มอยู่ เปลี่ยนอาชีพแต้มคืนและอาวุธหลุดเข้ากระเป๋าแม้เต็ม", () => {
    const same = hero({ awakens: 2, points: { atk: 2 } });
    same.awaken("sword");
    expect(same.points).toEqual({ atk: 2 });
    const full = Array.from({ length: BAG_SIZE }, (_, i): Item => ({ ...weapon("mage", false), id: `f${i}` }));
    const other = hero({ awakens: 2, points: { atk: 2 } }, [weapon("sword"), ...full]);
    expect(other.awaken("archer")).toBe(true);
    expect(other).toMatchObject({ job: "archer", savedJob: "archer", points: {}, awakens: 3 });
    expect(other.bag.items).toHaveLength(BAG_SIZE + 1);
    expect(other.bag.items.some((i) => i.on)).toBe(false);
    expect(other.hp).toBe(other.stats.hp);
    other.spend("hp");
    other.setJob(null);
    expect(other.points).toEqual({});
  });

  it("ใส่แต้มแล้วค่าพลังเปลี่ยนทันที คืนแต้มแล้วกลับเท่าเดิม", () => {
    const me = hero({ awakens: 1 });
    const { atk } = me.stats;
    expect([me.spend("atk"), me.spend("atk")]).toEqual([true, false]);
    expect(me.stats.atk).toBeGreaterThan(atk);
    me.resetPoints();
    expect([me.stats.atk, me.points]).toEqual([atk, {}]);
  });
});

it.each([["sword", 1, 20], ["archer", 1, 60], ["archer", 3, 60], ["mage", 1, 60], ["mage", 3, 30]] as const)("แต้มสกิลของ %s ท่า %d แรงขึ้นเฉพาะท่านั้น", (job, slot, away) => {
  const damage = (points: Record<string, number>, basic: boolean) => {
    const game = setup(arena(spawn("goblin", 8)));
    const me = game.add("a", 480 - away, 480, 10, undefined, job);
    Object.assign(me, { awakens: 50, points });
    me.refreshStats();
    Object.assign(game.monster, { x: 480, y: 480, hp: 5000 });
    facingTo(me, game.monster);
    if (basic) me.attacking = true; else me.castSkill(slot, me.angle, game.now);
    const [hit] = hitsOn(game.run(1500), game.monster.id);
    return hit!.t === "hit" ? hit!.amount : 0;
  };
  const plain = damage({}, false);
  expect(damage({ [`skill${slot}`]: 5 }, false) / plain).toBeCloseTo(1.5, 1);
  expect(damage({ [`skill${slot === 1 ? 3 : 1}`]: 5 }, false)).toBe(plain);
  expect(damage({ [`skill${slot}`]: 5 }, true)).toBe(damage({}, true));
});

it("แต้มท่าพุ่งลดคูลดาวน์", () => {
  const me = hero({ awakens: 5, points: { skill2: 5 }, mana: null });
  const map = arena([]);
  me.x = me.y = 480;
  const dashes = (now: number) => { me.casts = []; me.step(map, { dx: 0, dy: 0, dash: 0 }, now); me.step(map, { dx: 0, dy: 0 }, now); return me.casts.length; };
  expect([0, 4899, 4900].map(dashes)).toEqual([1, 0, 1]);
});

describe("ผ่านห้องจริง", () => {
  const game = useGameServer();
  const me = (room: Joined) => room.state.players.get(room.sessionId)!;
  const saved = async (accountId: string) => (await game.t.db.query<Record<string, unknown>>("select level, xp, job, awakens, points, gold from characters where account_id = $1", [accountId]))[0]!;
  const BESIDE = { x: TOWN.altar!.x, y: TOWN.altar!.y + 1.5 * TILE };
  const enter = async (columns: { level?: number; awakens?: number; zone?: string; x?: number; y?: number } = {}) => {
    const { level, awakens, zone, x, y } = { level: 10, awakens: 0, zone: "town", ...BESIDE, ...columns };
    const { token, accountId } = await game.signUp("nari");
    await game.t.db.query("update characters set level = $2, awakens = $3, zone = $4, x = $5, y = $6, job = 'sword', gold = 70 where account_id = $1", [accountId, level, awakens, zone, x, y]);
    const room = await game.join(token);
    const seen = { bags: [] as BagEvent[], fx: [] as FxEvent[], chat: [] as string[] };
    room.onMessage("bag", (bag: BagEvent) => seen.bags.push(bag));
    room.onMessage("fx", (events: FxEvent[]) => seen.fx.push(...events));
    room.onMessage("chat", ({ text }: ChatEvent) => seen.chat.push(text));
    room.send("sync");
    return { token, accountId, room, ...seen };
  };
  const settle = async (room: Joined) => {
    room.send("move", { seq: 1, dx: 0, dy: 0 });
    await vi.waitFor(() => expect(me(room).lastSeq).toBe(1));
  };

  it("ส่งซ้ำติดกันได้ครั้งเดียว ทุกคนเห็น และถึงฐานข้อมูลทันทีพร้อมกันทั้งเลเวลและโบนัส", async () => {
    const { room, accountId, fx, chat, token } = await enter();
    for (const bad of [null, {}, { job: "admin" }, { job: "__proto__" }]) room.send("awaken", bad);
    room.send("awaken", { job: "mage" });
    room.send("awaken", { job: "archer" });
    const { hp } = awakenedStats(1, "mage", { awakens: 1, points: {} });
    await vi.waitFor(() => expect(me(room)).toMatchObject({ level: 1, xp: 0, awakens: 1, job: "mage", hp, maxHp: hp }));
    await vi.waitFor(async () => expect(await saved(accountId)).toEqual({ level: 1, xp: 0, job: "mage", awakens: 1, points: {}, gold: 70 }), { timeout: 1500 });
    await vi.waitFor(() => expect(fx).toContainEqual({ t: "awaken", id: room.sessionId, awakens: 1 }));
    await vi.waitFor(() => expect(chat).toEqual(["nari ตื่นพลังครั้งที่ 1"]));
    await room.leave();
    expect(me(await game.join(token))).toMatchObject({ level: 1, awakens: 1 });
  });

  it.each([
    ["ไกลแท่น", { x: TOWN.spawn.x, y: TOWN.spawn.y }], ["เลเวล 9", { level: 9 }], ["ในทุ่ง", { zone: "field", x: TOWN.altar!.x, y: TOWN.altar!.y }],
  ])("%s ตื่นพลังไม่ได้", async (_, columns) => {
    const { room, accountId } = await enter(columns);
    room.send("awaken", { job: "sword" });
    await settle(room);
    expect(me(room).awakens).toBe(0);
    expect((await saved(accountId)).awakens).toBe(0);
  });

  it("ใส่แต้มได้เท่าที่มีและเฉพาะช่องจริง คืนได้ เจ้าของเห็นและเซฟ ไกลแท่นไม่ได้", async () => {
    const { room, accountId, bags } = await enter({ level: 1, awakens: 2 });
    for (const bad of [null, {}, { do: "spend" }, { do: "spend", key: "__proto__" }, { do: "spend", key: "mana" }]) room.send("points", bad);
    for (let i = 0; i < 3; i++) room.send("points", { do: "spend", key: "atk" });
    await vi.waitFor(() => expect(bags.at(-1)).toMatchObject({ points: { atk: 2 } }));
    expect(bags.at(-1)!.stats.atk).toBeCloseTo(playerStats(1).atk * 1.14);
    await vi.waitFor(async () => expect((await saved(accountId)).points).toEqual({ atk: 2 }), { timeout: 1500 });
    room.send("points", { do: "reset" });
    await vi.waitFor(() => expect(bags.at(-1)!.points).toEqual({}));
    Object.assign(game.room("town").seats.get(room.sessionId)!.fighter, TOWN.spawn);
    room.send("points", { do: "spend", key: "atk" });
    await settle(room);
    expect(bags.at(-1)!.points).toEqual({});
  });

  it("EXP ต่อเลเวลของคนที่ตื่นแล้วสูงขึ้นในเกมจริง", async () => {
    const { room } = await enter({ level: 1, awakens: 10 });
    const seat = game.room("town").seats.get(room.sessionId)!;
    seat.fighter.gainXp(xpToNext(1));
    await vi.waitFor(() => expect(me(room)).toMatchObject({ level: 1, xp: 60 }));
  });
});
