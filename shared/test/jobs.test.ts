import { describe, expect, it } from "vitest";
import {
  JOBS, LEAP, SHOTS, SKILLS, TILE, ZONES, buildMap, clearShot, isBlocked, jobOf, playerStats, stepInput, stopsShot,
} from "../src/index.ts";

const map = (...rows: string[]) => buildMap({ id: "field", name: "ลานทดสอบ", theme: "x", rows, objects: [], lights: [], gates: [], spawn: { x: 24, y: 24 } });
const at = (x: number, y: number) => ({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE });

it("ค่านักดาบไม่เปลี่ยน", () => {
  expect(playerStats(8)).toEqual(playerStats(8, "sword"));
  expect(playerStats(8)).toMatchObject({ hp: 260, mana: 85, atk: 26, def: 22, dodge: 0.03, penetration: 0, critChance: 0.05, hpRegen: 0.005 });
  expect(SKILLS.sword.map(({ name, level, mana, cooldownMs }) => [name, level, mana, cooldownMs])).toEqual([["ฟันกว้าง", 1, 10, 4000], ["พุ่งชน", 3, 15, 7000], ["ตั้งรับ", 6, 20, 12000]]);
});

it("นักธนูหลบเก่ง นักเวทแรงแต่บาง", () => {
  const [archer, mage] = [playerStats(8, "archer"), playerStats(8, "mage")];
  expect(archer).toMatchObject({ hp: 200, mana: 85, dodge: 0.08, penetration: 0, critChance: 0.05 });
  expect(archer.atk).toBeCloseTo(23.4, 5);
  expect(archer.def).toBeCloseTo(12.6, 5);
  expect(mage).toMatchObject({ hp: 166, mana: 142, dodge: 0.03, penetration: 0.1 });
  expect(mage.atk).toBeCloseTo(29.4, 5);
  expect(mage.def).toBeCloseTo(8.4, 5);
});

it("อาชีพที่ว่างหรือไม่รู้จักเล่นเป็นนักดาบ", () => {
  expect([null, "", "ninja", "toString", "mage"].map(jobOf)).toEqual(["sword", "sword", "sword", "sword", "mage"]);
});

describe("วาร์ป", () => {
  const open = map(...Array.from({ length: 20 }, () => ".".repeat(20)));
  const warp = (grid: Parameters<typeof stepInput>[0], from: { x: number; y: number }, angle: number) => stepInput(grid, from, { dx: 0, dy: 0, dash: angle }, "mage");

  it("ในที่โล่งไป 80 หน่วยในก้าวเดียว", () => {
    expect(LEAP.mage).toEqual({ ticks: 1, step: 80 });
    expect(warp(open, { x: 100, y: 100 }, 0)).toEqual({ x: 180, y: 100 });
  });

  it("หยุดก่อนกำแพง ไม่ข้ามไปอีกฝั่ง", () => {
    const walled = map(...Array.from({ length: 20 }, () => "........F..........."));
    const end = warp(walled, { x: 88, y: 100 }, 0);
    expect(end.x).toBeGreaterThan(115);
    expect(end.x).toBeLessThan(8 * TILE);
  });

  it.each(Object.values(ZONES))("จากทุกช่องของ $id ทั้ง 8 ทิศ ไม่จบในที่ที่เดินไม่ได้", (zone) => {
    const bad: string[] = [];
    zone.solid.forEach((solid, i) => {
      if (solid) return;
      const from = at(i % zone.width, Math.floor(i / zone.width));
      for (let k = 0; k < 8; k++) {
        const end = warp(zone, from, (k * Math.PI) / 4);
        if (isBlocked(zone, end.x, end.y)) bad.push(`${from.x},${from.y} ทิศ ${k}`);
      }
    });
    expect(bad).toEqual([]);
  });
});

it("น้ำไม่บังกระสุน ต้นไม้และนอกแผนที่บัง", () => {
  const field = map(".....", ".~.F.", ".....");
  expect([at(1, 1), at(3, 1), at(0, 0), { x: -1, y: 5 }, { x: 5, y: 999 }].map((p) => stopsShot(field, p))).toEqual([false, true, false, true, true]);
  expect(clearShot(field, at(0, 1), at(2, 1))).toBe(true);
  expect(clearShot(field, at(2, 1), at(4, 1))).toBe(false);
});

it("กระสุนทุกแบบมีระยะและความเร็วที่ไปถึงใน 1 วินาที", () => {
  for (const { speed, range } of Object.values(SHOTS)) expect(range / speed).toBeLessThan(1);
  expect(JOBS).toHaveLength(3);
});
