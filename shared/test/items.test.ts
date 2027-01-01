import { expect, it } from "vitest";
import {
  BASE_STATS, BONUSES, DROP_CHANCE, type Item, JOBS, type Job, RARITIES, RARITY_ORDER, buyPrice, canWear, itemIcon, itemName, playerStats, rollDrop, rollItem, rollJob, sellPrice, shopStock, withItems,
} from "../src/index.ts";

/** ตัวสุ่มมี seed ผลจึงเหมือนเดิมทุกครั้ง */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
let id = 0;
const newId = () => `i${++id}`;
const many = (count: number, level = 5) => { const random = seeded(7); return Array.from({ length: count }, () => rollItem(level, "sword", random, newId)); };

it("สุ่ม 20,000 ชิ้นได้ความหายากใกล้ 70/22/7/1 และช่องละเท่าๆ กัน", () => {
  const items = many(20_000);
  const share = (test: (item: Item) => boolean) => items.filter(test).length / items.length;
  for (const [rarity, chance] of [["common", 0.7], ["good", 0.22], ["rare", 0.07], ["legendary", 0.01]] as const) {
    expect(Math.abs(share((i) => i.rarity === rarity) - chance)).toBeLessThan(0.01);
  }
  for (const slot of ["weapon", "armor", "trinket"]) expect(Math.abs(share((i) => i.slot === slot) - 1 / 3)).toBeLessThan(0.02);
  expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
});

it("จำนวนค่าพิเศษเป็น 0/1/2/3 ตามความหายาก และอยู่ในช่วงของตาราง", () => {
  const seen = new Set<string>();
  for (const item of many(5000)) {
    const bonuses = BONUSES.filter((b) => item.stats[b.stat] !== undefined);
    expect(bonuses).toHaveLength(RARITY_ORDER.indexOf(item.rarity));
    for (const { stat, from, to, step } of bonuses) {
      seen.add(stat);
      const value = item.stats[stat]!;
      expect(value).toBeGreaterThanOrEqual(from * step - 1e-9);
      expect(value).toBeLessThanOrEqual(to * step + 1e-9);
    }
  }
  expect([...seen].sort()).toEqual(["attackSpeed", "critChance", "critDamage", "dodge", "haste", "hpRegen", "lifesteal", "penetration"]);
});

it("ค่าหลักอยู่ในช่วง 0.9-1.1 ของสูตรทุกเลเวล และเป็นจำนวนเต็มอย่างน้อย 1", () => {
  for (let level = 1; level <= 10; level++) {
    for (const { slot, rarity, stats } of many(300, level)) {
      const { multiplier } = RARITIES[rarity];
      const near = (value: number | undefined, base: number) => {
        expect(Number.isInteger(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(Math.max(1, Math.round(base * multiplier * 0.9)));
        expect(value).toBeLessThanOrEqual(Math.round(base * multiplier * 1.1));
      };
      if (slot === "weapon") near(stats.atk, 3 + level);
      else if (slot === "armor") { near(stats.hp, 10 + 6 * level); near(stats.def, 2 + 0.8 * level); }
      else if (stats.hp !== undefined) near(stats.hp, 8 + 4 * level);
      else near(stats.atk, 1 + 0.5 * level);
    }
  }
});

it("ดรอปราว 12%", () => {
  const random = seeded(3);
  const drops = Array.from({ length: 20_000 }, () => rollDrop(4, "sword", random, newId)).filter((item) => item !== undefined);
  expect(Math.abs(drops.length / 20_000 - DROP_CHANCE)).toBeLessThan(0.01);
  expect(drops.every((item) => item.level === 4 && !item.on)).toBe(true);
});

const item = (extra: Partial<Item>): Item => ({ id: "a", slot: "weapon", level: 5, rarity: "common", stats: { atk: 8 }, on: true, ...extra });

it("รวมค่าพลังเฉพาะชิ้นที่ใส่ และไม่แก้ค่าตั้งต้น", () => {
  const base = playerStats(5);
  const before = { ...base };
  const total = withItems(base, [item({ stats: { atk: 8, lifesteal: 0.03 } }), item({ slot: "armor", stats: { hp: 40, def: 6 } }), item({ stats: { atk: 100 }, on: false })]);
  expect(total).toEqual({ ...before, atk: before.atk + 8, lifesteal: 0.03, hp: before.hp + 40, def: before.def + 6 });
  expect(base).toEqual(before);
});

it("ร้านขายเลเวล 1, 4, 7 ตามเลเวลผู้เล่น ราคา 100, 400, 700 ครบสามช่องและค่าคงที่", () => {
  const levels = Array.from({ length: 10 }, (_, i) => shopStock(i + 1, "sword")[0]!.level);
  expect(levels).toEqual([1, 1, 1, 4, 4, 4, 7, 7, 7, 7]);
  expect([1, 4, 7].map(buyPrice)).toEqual([100, 400, 700]);
  expect(shopStock(5, "archer")).toEqual([
    { slot: "weapon", job: "archer", level: 4, rarity: "common", stats: { atk: 7 } },
    { slot: "armor", level: 4, rarity: "common", stats: { hp: 34, def: 5 } },
    { slot: "trinket", level: 4, rarity: "common", stats: { atk: 3 } },
  ]);
});

it("ซื้อแล้วขายคืนขาดทุนเสมอ และของหายากกว่าขายแพงกว่า", () => {
  for (const level of [1, 4, 7]) for (const stock of shopStock(level, "sword")) expect(sellPrice(stock)).toBeLessThan(buyPrice(level));
  expect(RARITY_ORDER.map((rarity) => sellPrice(item({ rarity })))).toEqual([40, 100, 300, 1000]);
});

it("ชื่อและไอคอนตามเลเวล ตำนานมีแบบของตัวเอง", () => {
  expect([1, 3, 5, 8].map((level) => itemName(item({ level })))).toEqual(["มีดสั้น", "ดาบโค้ง", "ดาบยาว", "ดาบใหญ่"]);
  expect(new Set(many(3000, 8).concat(many(3000, 2), many(3000, 4), many(3000, 6)).map((drop) => itemIcon(drop))).size).toBe(23);
  expect(itemIcon(item({ slot: "trinket", stats: { hp: 20 } }))).not.toBe(itemIcon(item({ slot: "trinket", stats: { atk: 3 } })));
});

it("ทุกคนมีฟื้นฟู 0.5% ต่อวินาที", () => {
  expect([BASE_STATS.hpRegen, playerStats(1).hpRegen, playerStats(10).hpRegen]).toEqual([0, 0.005, 0.005]);
});

it("อาวุธรุ่นเก่าที่ไม่มีอาชีพ ชื่อและไอคอนตามคนถือ เกราะกับเครื่องประดับเหมือนกันทุกอาชีพ", () => {
  const names = (job: Job) => [1, 3, 5, 8].map((level) => itemName(item({ level }), job));
  expect(names("archer")).toEqual(["ธนูสั้น", "ธนูศึก", "ธนูยาว", "ธนูใหญ่"]);
  expect(names("mage")).toEqual(["ไม้เท้าตะขอ", "ไม้เท้าเพลิง", "ไม้เท้ากระดูก", "ไม้เท้าตะวัน"]);
  const legend = item({ rarity: "legendary" });
  expect(JOBS.map((job) => itemName(legend, job))).toEqual(["ดาบเสี้ยวด้ามทอง", "ธนูสายฟ้า", "ไม้เท้าพงไพร"]);
  expect(new Set(JOBS.flatMap((job) => [...[1, 3, 5, 8].map((level) => itemIcon(item({ level }), job)), itemIcon(legend, job)])).size).toBe(15);
  for (const slot of ["armor", "trinket"] as const) expect(new Set(JOBS.map((job) => itemName(item({ slot }), job))).size).toBe(1);
});

it("อาวุธที่ดรอปเป็นของอาชีพตัวเองครึ่งหนึ่ง ที่เหลือแบ่งอาชีพอื่นเท่ากัน เกราะกับเครื่องประดับไม่มีอาชีพ", () => {
  for (const own of JOBS) {
    const random = seeded(11);
    const items = Array.from({ length: 20_000 }, () => rollItem(5, own, random, newId));
    const weapons = items.filter((i) => i.slot === "weapon");
    for (const job of JOBS) expect(Math.abs(weapons.filter((i) => i.job === job).length / weapons.length - (job === own ? 0.5 : 0.25)), `${own} ได้ ${job}`).toBeLessThan(0.02);
    expect(items.every((i) => (i.slot === "weapon") === (i.job !== undefined))).toBe(true);
  }
});

it("เพิ่มอาชีพใหม่แล้วโอกาสแบ่งใหม่เอง: ตัวเองครึ่งหนึ่ง อีกสี่อาชีพเท่ากัน", () => {
  const random = seeded(5);
  const jobs = ["sword", "archer", "mage", "priest", "thief"];
  const got = Array.from({ length: 20_000 }, () => rollJob("priest", random, jobs));
  for (const job of jobs) expect(Math.abs(got.filter((g) => g === job).length / got.length - (job === "priest" ? 0.5 : 0.125)), job).toBeLessThan(0.02);
  expect(rollJob("sword", () => 0.999, ["sword"])).toBe("sword");
});

it("อาวุธมีอาชีพติดตัว: ชื่อไม่เปลี่ยนตามคนถือ และใส่ได้เฉพาะอาชีพนั้น", () => {
  const bow = item({ job: "archer" });
  expect(JOBS.map((job) => itemName(bow, job))).toEqual(["ธนูยาว", "ธนูยาว", "ธนูยาว"]);
  expect(JOBS.map((job) => canWear(bow, job))).toEqual([false, true, false]);
  expect(JOBS.every((job) => canWear(item({}), job) && canWear(item({ slot: "armor" }), job))).toBe(true);
});
