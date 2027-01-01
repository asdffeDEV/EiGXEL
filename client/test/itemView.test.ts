import { type Item, JOBS, RARITY_ORDER } from "@mmo/shared";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { itemIcon, rollItem } from "@mmo/shared";
import { expect, it } from "vitest";
import { compareRows, gainText, lootText, ownerText } from "../src/ui/itemText.ts";

const item = (extra: Partial<Item>): Item => ({ id: "a", slot: "weapon", level: 5, rarity: "rare", stats: { atk: 10, critChance: 0.05 }, on: false, ...extra });

it("เทียบของ: เพิ่ม ลด และค่าที่หายไปแสดงครบตามลำดับ", () => {
  const worn = item({ id: "b", stats: { atk: 12, lifesteal: 0.03 } });
  expect(compareRows(item({}), worn)).toEqual([
    { name: "พลังโจมตี", value: "10", diff: -2, change: "-2" },
    { name: "คริติคอล", value: "5%", diff: 0.05, change: "+5%" },
    { name: "ดูดเลือด", value: "0%", diff: -0.03, change: "-3%" },
  ]);
});

it("ไม่มีชิ้นเดิมเทียบกับ 0 และค่าเท่ากันไม่ขึ้นส่วนต่าง", () => {
  expect(compareRows(item({ stats: { hp: 40, hpRegen: 0.003 } }), undefined)).toEqual([
    { name: "HP", value: "40", diff: 40, change: "+40" },
    { name: "ฟื้นฟู", value: "0.3%/วิ", diff: 0.003, change: "+0.3%/วิ" },
  ]);
  expect(compareRows(item({}), item({ id: "b" })).map((row) => row.change)).toEqual(["", ""]);
});

it("ป้ายได้ของ: ของใหม่ กระเป๋าเต็ม และเสียทองตอนล้ม ส่วนทองธรรมดาไม่ขึ้นป้าย", () => {
  expect(lootText({ gold: 5 })).toEqual([]);
  expect(lootText({ gold: 5, item: item({}) }).map((t) => t.text)).toEqual(["ได้ ดาบยาว Lv.5 (หายาก)"]);
  expect(lootText({ gold: 5, item: item({}) }, "archer").map((t) => t.text)).toEqual(["ได้ ธนูยาว Lv.5 (หายาก)"]);
  expect(lootText({ gold: 5, item: item({ job: "archer" }) }, "mage").map((t) => t.text)).toEqual(["ได้ ธนูยาว Lv.5 (หายาก) สำหรับนักธนู"]);
  expect(lootText({ gold: 5, item: item({ job: "archer" }) }, "archer").map((t) => t.text)).toEqual(["ได้ ธนูยาว Lv.5 (หายาก)"]);
  const junk = item({ id: "j", rarity: "common", level: 1 });
  expect(lootText({ gold: 5, item: junk, sold: junk }).map((t) => t.text)).toEqual(["กระเป๋าเต็ม ขาย มีดสั้น Lv.1 (ธรรมดา) ได้ 8 ทอง"]);
  expect(lootText({ gold: 5, item: item({}), sold: junk })).toHaveLength(2);
  expect(lootText({ gold: -10 }).map((t) => t.text)).toEqual(["ล้มลง เสียทอง 10"]);
});

it("ของทุกแบบที่สุ่มได้มีไฟล์ไอคอนจริง", () => {
  const icons = new Set(["potion", "coins"]);
  for (let i = 0; i < 4000; i++) icons.add(itemIcon(rollItem(1 + (i % 10), JOBS[i % JOBS.length]!, Math.random, () => "x")));
  expect(icons.size).toBeGreaterThan(RARITY_ORDER.length);
  for (const icon of icons) expect(existsSync(join(import.meta.dirname, `../public/art/items/${icon}.png`)), icon).toBe(true);
});

it("ตัวเลขลอยตอนได้รางวัล: EXP กับทอง เลเวลเต็มเหลือแต่ทอง และเสียทองไม่ลอย", () => {
  expect(gainText({ gold: 4, xp: 22, at: { x: 1, y: 2 } })).toEqual([{ text: "+22 EXP", style: "xp" }, { text: "+4 ทอง", style: "gold" }]);
  expect(gainText({ gold: 4, xp: 0, at: { x: 1, y: 2 } })).toEqual([{ text: "+4 ทอง", style: "gold" }]);
  expect(gainText({ gold: -10 })).toEqual([]);
});

it("บอกว่าอาวุธเป็นของอาชีพไหน เกราะและเครื่องประดับไม่ต้องบอก", () => {
  expect([item({ job: "mage" }), item({}), item({ slot: "armor" })].map(ownerText)).toEqual(["สำหรับนักเวท", "ใช้ได้ทุกอาชีพ", ""]);
});
