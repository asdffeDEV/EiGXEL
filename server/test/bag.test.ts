import { BAG_SIZE, type Item, MAX_POTIONS, type Rarity } from "@mmo/shared";
import { expect, it } from "vitest";
import { Bag } from "../src/characters/Bag.ts";

let last = 0;
const newId = () => `n${++last}`;
const item = (id: string, extra: Partial<Item> = {}): Item => ({ id, slot: "weapon", level: 5, rarity: "common", stats: { atk: 8 }, on: false, ...extra });
const bagOf = (items: Item[], gold = 0, potions = 0) => new Bag({ gold, potions, items }, newId);
const full = (rarity: Rarity, extra: Item[] = []) => bagOf([...Array.from({ length: BAG_SIZE }, (_, i) => item(`f${i}`, { rarity, level: 3 + (i % 3) })), ...extra]);
const loose = (bag: Bag) => bag.items.filter((i) => !i.on).length;

it("ใส่ชิ้นใหม่ช่องเดิมสลับกัน คนละช่องใส่พร้อมกันได้ และรายการเก่าไม่ถูกแก้ในที่", () => {
  const bag = bagOf([item("a", { on: true }), item("b"), item("c", { slot: "armor" })]);
  const before = bag.items;
  const copy = structuredClone(before);
  expect([bag.equip("b"), bag.equip("c")]).toEqual([true, true]);
  expect(bag.items.filter((i) => i.on).map((i) => i.id)).toEqual(["b", "c"]);
  expect(before).toEqual(copy);
  expect(bag.items).not.toBe(before);
});

it("คำสั่งที่ทำไม่ได้คืน false และไม่สร้างรายการใหม่", () => {
  const bag = bagOf([item("a", { on: true }), item("b")], 10);
  const { items } = bag;
  expect([bag.equip("a"), bag.equip("x"), bag.unequip("b"), bag.unequip("x"), bag.sell("a"), bag.sell("x"), bag.buyItem("weapon", 1), bag.buyPotions(1), bag.takePotion()])
    .toEqual(Array(9).fill(false));
  expect(bag.items).toBe(items);
  expect([bag.gold, bag.potions]).toEqual([10, 0]);
});

it("ขายรหัสเดิมซ้ำได้ทองครั้งเดียว ขายของธรรมดาทั้งหมดไม่แตะชิ้นที่ใส่และของดี", () => {
  const bag = bagOf([item("a", { on: true }), item("b"), item("c", { level: 2 }), item("d", { rarity: "good" })]);
  expect([bag.sell("b"), bag.sell("b")]).toEqual([true, false]);
  expect(bag.gold).toBe(40);
  expect(bag.sellCommon()).toBe(16);
  expect(bag.sellCommon()).toBe(0);
  expect(bag.items.map((i) => i.id)).toEqual(["a", "d"]);
  expect(bag.gold).toBe(56);
});

it("ซื้อของตามเลเวลผู้เล่น หักทองพอดี ทองไม่พอซื้อไม่ได้และไม่ติดลบ", () => {
  const bag = bagOf([], 799);
  expect([bag.buyItem("armor", 5), bag.buyItem("armor", 5)]).toEqual([true, false]);
  expect(bag.gold).toBe(399);
  expect(bag.items).toEqual([expect.objectContaining({ slot: "armor", level: 4, rarity: "common", on: false })]);
});

it("ซื้อยาได้ไม่เกิน 20 ขวด และไม่ซื้อครึ่งเดียว", () => {
  const bag = bagOf([], 1000, MAX_POTIONS - 4);
  expect([bag.buyPotions(5), bag.buyPotions(1)]).toEqual([false, true]);
  expect([bag.gold, bag.potions]).toEqual([970, MAX_POTIONS - 3]);
});

it("กระเป๋าเต็ม: ธรรมดาขายชิ้นใหม่ ตำนานขายชิ้นธรรมดาหรือดีที่ถูกที่สุดแทน", () => {
  const bag = full("common", [item("worn", { on: true, level: 1 })]);
  expect(bag.add(item("new")).sold?.id).toBe("new");
  expect(bag.gold).toBe(40);
  expect(bag.add(item("gem", { rarity: "legendary" })).sold?.id).toBe("f0");
  expect(bag.items.some((i) => i.id === "gem")).toBe(true);
  expect(bag.items.some((i) => i.id === "worn")).toBe(true);
  expect([bag.gold, loose(bag)]).toEqual([64, BAG_SIZE]);
  const rich = full("rare");
  expect(rich.add(item("gem", { rarity: "legendary" })).sold?.id).toBe("gem");
  expect(rich.gold).toBe(1000);
  expect(bagOf([]).add(item("new"))).toEqual({ sold: undefined });
});

it("กระเป๋าเต็มยังสลับของได้ แต่ถอดและซื้อไม่ได้", () => {
  const bag = full("common", [item("worn", { on: true })]);
  bag.earn(5000);
  expect([bag.unequip("worn"), bag.buyItem("weapon", 1), bag.equip("f0")]).toEqual([false, false, true]);
  expect([loose(bag), bag.gold]).toEqual([BAG_SIZE, 5000]);
});

it("ตายเสียทอง 5% ปัดลง", () => {
  const bag = bagOf([], 199);
  expect([bag.loseOnDeath(), bag.gold]).toEqual([9, 190]);
  expect(bagOf([], 19).loseOnDeath()).toBe(0);
});
