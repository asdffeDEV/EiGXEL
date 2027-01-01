import { BAG_SIZE, type BagEvent, type ChatEvent, type Item, TILE, TOWN, type UpgradeEvent } from "@mmo/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Bag } from "../src/characters/Bag.ts";
import { parseItems } from "../src/characters/items.ts";
import { ZoneRoom } from "../src/rooms/ZoneRoom.ts";
import { type Joined, useGameServer } from "./gameServer.ts";

const item = (id: string, extra: Partial<Item> = {}): Item => ({ id, slot: "weapon", level: 5, rarity: "common", stats: { atk: 10 }, on: false, ...extra });
const bagOf = (items: Item[], gold = 10_000) => new Bag({ gold, potions: 0, items }, () => "new");
const [hit, miss] = [() => 0, () => 0.999];
afterEach(() => { vi.restoreAllMocks(); });

describe("Bag.upgrade", () => {
  it("ติด: เสียทองและของที่ใช้ ขั้นเพิ่ม และล้างจำนวนครั้งที่พลาด", () => {
    const bag = bagOf([item("a", { plus: 3, fails: 2, on: true }), item("b", { job: "mage" })]);
    expect(bag.upgrade("a", 4, "b", hit)).toBe("up");
    expect(bag.items).toEqual([item("a", { plus: 4, on: true })]);
    expect(bag.gold).toBe(10_000 - 400);
  });

  it("พลาด: เสียเท่ากัน ขั้นเท่าเดิม และครั้งต่อไปโอกาสเพิ่ม", () => {
    const bag = bagOf([item("a", { plus: 8 }), item("b"), item("c")]);
    expect(bag.upgrade("a", 9, "b", () => 0.015)).toBe("fail");
    expect(bag.items).toEqual([item("a", { plus: 8, fails: 1 }), item("c")]);
    expect(bag.gold).toBe(10_000 - 900);
    expect(bag.upgrade("a", 9, "c", () => 0.015)).toBe("up");
  });

  it("+1 ถึง +3 ติดเสมอ และไม่กินของที่ส่งมา", () => {
    const bag = bagOf([item("a"), item("b")]);
    expect([1, 2, 3].map((to) => bag.upgrade("a", to, "b", miss))).toEqual(["up", "up", "up"]);
    expect(bag.items.map((i) => i.id)).toEqual(["a", "b"]);
  });

  it("ทำไม่ได้ไม่เสียอะไรเลย", () => {
    const bag = bagOf([item("a", { plus: 3 }), item("b"), item("armor", { slot: "armor" }), item("low", { level: 2 }), item("worn", { on: true })], 400);
    const { items } = bag;
    const tries: [string, number, string?][] = [["a", 4], ["a", 4, "a"], ["a", 4, "worn"], ["a", 4, "armor"], ["a", 4, "low"], ["a", 4, "none"], ["a", 3, "b"], ["a", 5, "b"], ["none", 1, "b"]];
    expect(tries.map(([id, to, material]) => bag.upgrade(id, to, material, hit))).toEqual(tries.map(() => undefined));
    expect([bag.gold, bag.items === items]).toEqual([400, true]);
    const poor = bagOf([item("a")], 99);
    expect([poor.upgrade("a", 1, undefined, hit), poor.gold]).toEqual([undefined, 99]);
  });

  it("ของตีบวกไม่ถูกขายรวมหรือขายเองตอนกระเป๋าเต็ม", () => {
    const bag = bagOf([item("a", { plus: 1, level: 1 }), ...Array.from({ length: BAG_SIZE - 1 }, (_, i) => item(`f${i}`))]);
    expect(bag.add(item("rare", { rarity: "rare" })).sold?.id).toBe("f0");
    bag.sellCommon();
    expect(bag.items.map((i) => i.id)).toEqual(["a", "rare"]);
  });
});

it("ของที่มีขั้นอ่านกลับได้ ของเก่าไม่มีขั้นก็อ่านได้", () => {
  const items = [item("a", { plus: 12, fails: 3 }), item("b")];
  expect(parseItems(JSON.parse(JSON.stringify(items)))).toEqual({ items, unknownItems: [] });
});

describe("ผ่านห้องจริง", () => {
  const game = useGameServer();
  const me = (room: Joined) => room.state.players.get(room.sessionId)!;
  const BESIDE = { x: TOWN.anvil!.x, y: TOWN.anvil!.y + 1.5 * TILE };
  const enter = async (items: Item[], at: { x: number; y: number; zone?: string } = BESIDE) => {
    const { token, accountId } = await game.signUp("nari");
    await game.t.db.query("update characters set zone = $2, x = $3, y = $4, gold = 5000, items = $5::text::jsonb where account_id = $1", [accountId, at.zone ?? "town", at.x, at.y, JSON.stringify(items)]);
    const room = await game.join(token);
    const seen = { bags: [] as BagEvent[], results: [] as UpgradeEvent[], chat: [] as string[] };
    room.onMessage("bag", (bag: BagEvent) => seen.bags.push(bag));
    room.onMessage("upgraded", (event: UpgradeEvent) => seen.results.push(event));
    room.onMessage("chat", ({ text }: ChatEvent) => seen.chat.push(text));
    room.send("sync");
    await vi.waitFor(() => expect(seen.bags).toHaveLength(1));
    const saved = async () => (await game.t.db.query<{ gold: number; items: Item[] }>("select gold, items from characters where account_id = $1", [accountId]))[0]!;
    return { room, token, saved, ...seen };
  };
  const settle = async (room: Joined) => {
    room.send("move", { seq: 1, dx: 0, dy: 0 });
    await vi.waitFor(() => expect(me(room).lastSeq).toBe(1));
  };

  it("ส่งซ้ำตีครั้งเดียว ค่าพลังของที่ใส่เปลี่ยน ทองกับของเซฟพร้อมกัน", async () => {
    const { room, bags, results, saved } = await enter([item("a", { on: true })]);
    const { atk } = bags[0]!.stats;
    for (let i = 0; i < 3; i++) room.send("upgrade", { id: "a", to: 1 });
    await vi.waitFor(() => expect(bags.at(-1)).toMatchObject({ gold: 4900, items: [{ id: "a", plus: 1 }] }));
    expect(bags.at(-1)!.stats.atk).toBeCloseTo(atk + 1);
    await vi.waitFor(async () => expect(await saved()).toMatchObject({ gold: 4900, items: [{ id: "a", plus: 1 }] }), { timeout: 1500 });
    expect(results).toEqual([{ id: "a", ok: true, plus: 1 }]);
  });

  it("ข้อความผิดรูป ไกลทั่ง หรืออยู่ในทุ่ง ไม่มีผล", async () => {
    const near = await enter([item("a")]);
    for (const bad of [null, {}, { id: "a" }, { id: "a", to: 0 }, { id: "a", to: 1.5 }, { id: "a", to: 1, material: 5 }, { id: "__proto__", to: 1 }]) near.room.send("upgrade", bad);
    await settle(near.room);
    Object.assign(game.room("town").seats.get(near.room.sessionId)!.fighter, TOWN.spawn);
    near.room.send("upgrade", { id: "a", to: 1 });
    near.room.send("move", { seq: 2, dx: 0, dy: 0 });
    await vi.waitFor(() => expect(me(near.room).lastSeq).toBe(2));
    expect([near.bags.length, near.results.length]).toEqual([1, 0]);
  });

  it("ตีติด +7 ประกาศทุกคนหลังเข้าคิวเซฟแล้ว ส่วน +6 ไม่ประกาศ", async () => {
    const { room, results, chat } = await enter([item("a", { plus: 5 }), item("b"), item("c")]);
    const order: string[] = [];
    const { saver } = game.services;
    const update = saver.update.bind(saver);
    vi.spyOn(saver, "update").mockImplementation((data) => { order.push(`save ${data.items.find((i) => i.id === "a")?.plus}`); update(data); });
    const broadcast = ZoneRoom.world.broadcastChat.bind(ZoneRoom.world);
    vi.spyOn(ZoneRoom.world, "broadcastChat").mockImplementation((event) => { order.push(event.text); broadcast(event); });
    vi.spyOn(Math, "random").mockReturnValue(0);
    room.send("upgrade", { id: "a", to: 6, material: "b" });
    await vi.waitFor(() => expect(results).toHaveLength(1));
    room.send("upgrade", { id: "a", to: 7, material: "c" });
    await vi.waitFor(() => expect(chat).toEqual(["nari ตีบวก ดาบยาว +7 สำเร็จ"]));
    expect(order.slice(0, 3)).toEqual(["save 6", "save 7", "nari ตีบวก ดาบยาว +7 สำเร็จ"]);
  });

  it("เห็นว่าพลาดแล้วรีบออก ทองกับของที่ใช้ไม่คืน", async () => {
    const { room, saved } = await enter([item("a", { plus: 8 }), item("b")]);
    vi.spyOn(Math, "random").mockReturnValue(0.999);
    const left = new Promise<void>((resolve) => room.onMessage("upgraded", () => resolve(room.leave().then(() => {}))));
    room.send("upgrade", { id: "a", to: 9, material: "b" });
    await left;
    await vi.waitFor(async () => expect(await saved()).toEqual({ gold: 4100, items: [item("a", { plus: 8, fails: 1 })] }));
  });

  it("หลุดก่อนถึง tick ถัดไป ผลที่ได้แล้วยังเซฟ", async () => {
    const { room, saved } = await enter([item("a", { plus: 8 }), item("b")]);
    const zone = game.room("town");
    const seat = zone.seats.get(room.sessionId)!;
    expect(seat.fighter.bag.upgrade("a", 9, "b", hit)).toBe("up");
    zone.kickAccount(seat.user.accountId, 4100);
    await vi.waitFor(async () => expect(await saved()).toEqual({ gold: 4100, items: [item("a", { plus: 9 })] }));
  });
});
