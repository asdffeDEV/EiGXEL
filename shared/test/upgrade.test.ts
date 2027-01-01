import { expect, it } from "vitest";
import { type Item, canFeed, isJunk, isPrecious, needsMaterial, upgradeChance, upgradePrice, upgradedStats, withItems, playerStats } from "../src/index.ts";

const item = (extra: Partial<Item> = {}): Item => ({ id: "a", slot: "weapon", level: 7, rarity: "common", stats: { atk: 11 }, on: false, ...extra });

it("โอกาสตามที่เจ้าของเลือก พลาดแล้วเพิ่มครั้งละ 1% ไม่เกิน 100%", () => {
  expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 50].map((to) => upgradeChance(to, 0))).toEqual([1, 1, 1, 0.7, 0.5, 0.3, 0.1, 0.05, 0.01, 0.01]);
  expect(upgradeChance(9, 4)).toBeCloseTo(0.05);
  expect(upgradeChance(9, 500)).toBe(1);
});

it("ราคาตามเลเวลและขั้น ตั้งแต่ +4 ใช้ของ", () => {
  expect([upgradePrice(7, 1), upgradePrice(7, 10)]).toEqual([140, 1400]);
  expect([3, 4].map(needsMaterial)).toEqual([false, true]);
});

it("บวกเฉพาะค่าหลัก 10% ของค่าเดิมต่อขั้น HP เป็นจำนวนเต็ม ไม่มีเพดาน", () => {
  expect(upgradedStats({ stats: { atk: 11, critChance: 0.05 }, plus: 9 })).toEqual({ atk: 20.9, critChance: 0.05 });
  expect(upgradedStats({ stats: { hp: 16, def: 3 }, plus: 1 })).toEqual({ hp: 18, def: 3.3 });
  expect(upgradedStats({ stats: { atk: 11 } })).toEqual({ atk: 11 });
  expect(upgradedStats({ stats: { hp: 58 }, plus: 1000 })).toEqual({ hp: 5858 });
  const base = playerStats(1);
  expect(withItems(base, [item({ plus: 9, on: true })]).atk).toBeCloseTo(base.atk + 20.9);
});

it("ของที่ใช้ตี: ช่องเดียวกัน ต่างอาชีพได้ ต่ำกว่าไม่เกิน 2 เลเวล ไม่ใช่ชิ้นที่ใส่หรือชิ้นเดียวกัน", () => {
  const target = item({ job: "sword" });
  const feed = (extra: Partial<Item>) => canFeed(target, item({ id: "b", ...extra }));
  expect([feed({ job: "mage" }), feed({ level: 5 }), feed({ level: 8 })]).toEqual([true, true, true]);
  expect([feed({ level: 4 }), feed({ slot: "armor" }), feed({ on: true }), feed({ id: "a" })]).toEqual([false, false, false, false]);
});

it("ของมีค่าต้องยืนยัน และของตีบวกไม่ใช่ของที่ขายรวม", () => {
  expect([item(), item({ rarity: "good" }), item({ rarity: "rare" }), item({ rarity: "legendary" }), item({ plus: 1 })].map(isPrecious)).toEqual([false, false, true, true, true]);
  expect([item(), item({ plus: 1 }), item({ on: true }), item({ rarity: "good" })].map(isJunk)).toEqual([true, false, false, false]);
});
