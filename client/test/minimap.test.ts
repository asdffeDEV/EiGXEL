import { MONSTERS, ZONES } from "@mmo/shared";
import { expect, it } from "vitest";
import { MARKERS, Newcomers, legendOf, terrain } from "../src/ui/minimapData.ts";

it("ตัวที่เกิดใหม่กะพริบ แต่ตัวที่อยู่ตั้งแต่เข้าพื้นที่ไม่กะพริบ", () => {
  const seen = new Newcomers();
  seen.update(["a", "b"], 0);
  expect([...["a", "b"].map((id) => seen.isNew(id, 0))]).toEqual([false, false]);
  seen.update(["a"], 200);
  seen.update(["a", "c"], 10_200);
  expect(seen.isNew("c", 10_300)).toBe(true);
  expect(seen.isNew("a", 10_300)).toBe(false);
  expect(seen.isNew("c", 13_000)).toBe(false);
});

it("ข้อมูลพื้นที่มาไม่พร้อมกันตอนเพิ่งเข้า ไม่นับว่าเกิดใหม่", () => {
  const seen = new Newcomers();
  seen.update([], 0);
  seen.update(["a"], 200);
  expect(seen.isNew("a", 200)).toBe(false);
  seen.reset();
  seen.update(["b"], 5000);
  expect(seen.isNew("b", 5000)).toBe(false);
});

it("มอนสเตอร์ทุกชนิดมีสีและรูปทรงไม่ซ้ำกัน", () => {
  const kinds = Object.keys(MONSTERS) as (keyof typeof MONSTERS)[];
  expect(new Set(kinds.map((k) => MARKERS[k].shape)).size).toBe(kinds.length);
  expect(new Set(kinds.map((k) => MARKERS[k].color)).size).toBe(kinds.length);
});

it("คำอธิบายบอกช่วงเลเวลของพื้นที่นั้น และเมืองไม่มีมอนสเตอร์", () => {
  expect(legendOf(ZONES.field).map(({ kind, text }) => [kind, text])).toEqual([["slime", "สไลม์ 1-3"], ["wolf", "หมาป่า 3-6"], ["goblin", "ก็อบลิน 6-8"]]);
  expect(legendOf(ZONES.town)).toEqual([]);
});

it("ภูมิประเทศมีสีครบทุกช่อง และน้ำกับป่าต่างจากพื้นที่เดินได้", () => {
  for (const map of Object.values(ZONES)) {
    const colors = terrain(map);
    expect(colors).toHaveLength(map.width * map.height);
    const [grass, water, forest] = [".", "~", "F"].map((tile) => colors[map.tiles.findIndex((t, i) => t === tile && (tile !== "." || !map.solid[i]))]);
    expect(new Set([grass, water, forest]).size).toBe(3);
  }
});
