import { type BagEvent, type Item, TOWN, ZONES } from "@mmo/shared";
import { expect, it, vi } from "vitest";
import { type Joined, useGameServer } from "./gameServer.ts";

const game = useGameServer();
const me = (room: Joined) => room.state.players.get(room.sessionId)!;
const old: Item = { id: "old", slot: "weapon", level: 5, rarity: "good", stats: { atk: 9 }, on: false };
async function shopper(name: string, at: { zone: string; x: number; y: number }) {
  const { token, accountId } = await game.signUp(name);
  await game.t.db.query("update characters set zone = $2, x = $3, y = $4, gold = 150, items = $5::text::jsonb where account_id = $1", [accountId, at.zone, at.x, at.y, JSON.stringify([old])]);
  const room = await game.join(token);
  const bags: BagEvent[] = [];
  room.onMessage("bag", (bag: BagEvent) => bags.push(bag));
  room.send("sync", {});
  await vi.waitFor(() => expect(bags).toHaveLength(1));
  const saved = async () => (await game.t.db.query<{ gold: number; potions: number; items: Item[] }>("select gold, potions, items from characters where account_id = $1", [accountId]))[0]!;
  return { room, bags, saved };
}
const counter = { zone: "town", x: TOWN.shop!.x, y: TOWN.shop!.y + 12 };

it("ซื้อขายนอกระยะร้าน ในทุ่ง หรือข้อความผิดรูปแบบ ไม่มีผล", async () => {
  const far = await shopper("far", { zone: "town", ...TOWN.spawn });
  const away = await shopper("away", { zone: "field", ...ZONES.field.spawn });
  const near = await shopper("near", counter);
  for (const { room } of [far, away]) { room.send("shop", { do: "sell", id: "old" }); room.send("shop", { do: "buyPotions", count: 1 }); }
  for (const message of [null, {}, { do: "buy", slot: "hat" }, { do: "buyPotions", count: -5 }, { do: "buyPotions", count: 2 }, { do: "sell" }]) near.room.send("shop", message);
  for (const { room } of [far, away, near]) {
    room.send("move", { seq: 1, dx: 1, dy: 0 });
    await vi.waitFor(() => expect(me(room).lastSeq).toBe(1));
  }
  expect([far, away, near].map(({ bags }) => bags.length)).toEqual([1, 1, 1]);
});

it("ส่งขายชิ้นเดิม 5 ครั้งรวดเดียว ได้ทองครั้งเดียว", async () => {
  const { room, bags, saved } = await shopper("nari", counter);
  for (let i = 0; i < 5; i++) room.send("shop", { do: "sell", id: "old" });
  await vi.waitFor(() => expect(bags.at(-1)).toMatchObject({ gold: 250, items: [] }));
  await vi.waitFor(async () => expect(await saved()).toMatchObject({ gold: 250, items: [] }));
});

it("ซื้อแล้วทองกับของในฐานข้อมูลเปลี่ยนพร้อมกัน และซื้อเกินทองไม่ได้", async () => {
  const { room, bags, saved } = await shopper("nari", counter);
  const seen: string[] = [];
  const { saver } = game.services;
  const update = saver.update.bind(saver);
  const save = vi.spyOn(saver, "update").mockImplementation((data) => { seen.push(`${data.gold}:${data.items.length}`); update(data); });
  room.send("shop", { do: "buy", slot: "armor" });
  room.send("shop", { do: "buy", slot: "armor" });
  await vi.waitFor(() => expect(bags.at(-1)).toMatchObject({ gold: 50 }));
  room.send("shop", { do: "buyPotions", count: 1 });
  await vi.waitFor(async () => expect(await saved()).toMatchObject({ gold: 20, potions: 4, items: [{ id: "old" }, { slot: "armor", level: 1 }] }));
  save.mockRestore();
  expect(new Set(seen)).toEqual(new Set(["50:2", "20:2"]));
});
