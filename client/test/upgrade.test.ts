import { type BagEvent, type Item, playerStats } from "@mmo/shared";
import { expect, it } from "vitest";
import { compareRows, itemTitle } from "../src/ui/itemText.ts";
import { upgradeView } from "../src/ui/upgradeView.ts";

const item = (id: string, extra: Partial<Item> = {}): Item => ({ id, slot: "weapon", level: 5, rarity: "common", stats: { atk: 11, critChance: 0.05 }, on: false, ...extra });
const bag = (items: Item[], gold = 5000): BagEvent => ({ gold, potions: 0, items, stats: playerStats(1), points: {} });

it("ชื่อมีขั้นบวก และค่าที่แสดงรวมขั้นแล้วพร้อมทศนิยม", () => {
  expect(itemTitle(item("a", { plus: 5 }))).toBe("ดาบยาว +5 Lv.5 (ธรรมดา)");
  expect(itemTitle(item("a"))).toBe("ดาบยาว Lv.5 (ธรรมดา)");
  expect(compareRows(item("a", { plus: 1 }), item("b"))[0]).toEqual({ name: "พลังโจมตี", value: "12.1", diff: 1.1, change: "+1.1" });
});

it("ขั้นแรกใช้แค่ทอง แสดงเฉพาะค่าที่เปลี่ยน", () => {
  expect(upgradeView(bag([item("a")]), "a")).toEqual({ to: 1, chance: "100%", price: 100, rows: [{ name: "พลังโจมตี", value: "12.1", diff: 1.1, change: "+1.1" }], materials: [], material: undefined, blocked: undefined });
  expect(upgradeView(bag([item("a")], 99), "a")!.blocked).toBe("ทองไม่พอ");
  expect(upgradeView(bag([]), "a")).toBeUndefined();
});

it("ตั้งแต่ +4 เลือกของถูกสุดที่ไม่มีค่าให้เอง ของมีค่าต้องเลือกเอง", () => {
  const target = item("a", { plus: 3, on: true });
  const view = upgradeView(bag([target, item("good", { rarity: "good" }), item("plain"), item("low", { level: 2 })]), "a")!;
  expect([view.materials.map((i) => i.id), view.material?.id, view.blocked]).toEqual([["plain", "good"], "plain", undefined]);
  expect(upgradeView(bag([target, item("good", { rarity: "good" }), item("plain")]), "a", "good")!.material?.id).toBe("good");
  const rare = bag([target, item("rare", { rarity: "rare" })]);
  expect(upgradeView(rare, "a")).toMatchObject({ material: undefined, blocked: "เลือกของที่จะใช้ตี" });
  expect(upgradeView(rare, "a", "rare")).toMatchObject({ material: { id: "rare" }, blocked: undefined });
  expect(upgradeView(bag([target]), "a")!.blocked).toBe("ไม่มีของที่ใช้ตีได้");
});

it("โอกาสรวมส่วนที่เพิ่มจากครั้งที่พลาด", () => {
  expect(upgradeView(bag([item("a", { plus: 4, fails: 1 })]), "a")!.chance).toBe("51%");
});
