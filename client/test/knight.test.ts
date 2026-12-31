import { expect, it } from "vitest";
import { appearanceOf } from "../src/game/appearance.ts";
import { walkFrame } from "../src/game/walkCycle.ts";

it("ชื่อเดียวกันได้รูปลักษณ์เดิม และชื่อต่างๆ ได้ครบทั้ง 24 แบบ", () => {
  expect(appearanceOf("นักรบ")).toEqual(appearanceOf("นักรบ"));
  const looks = new Set(Array.from({ length: 500 }, (_, i) => JSON.stringify(appearanceOf(`p${i}`))));
  expect(looks.size).toBe(24);
});

it("เลือกแถวตามทิศ และก้าวตามระยะที่เดินจริง", () => {
  expect(walkFrame("up", 0, true, 0)).toBe(1); // คอลัมน์ 0 ของแผ่นเดินคือท่ายืน
  expect(walkFrame("left", 4, true, 0)).toBe(9 + 2);
  expect(walkFrame("down", 28, true, 0)).toBe(18 + 8);
  expect(walkFrame("down", 32, true, 0)).toBe(18 + 1);
  expect(walkFrame("ไม่รู้จัก", 0, true, 0)).toBe(18 + 1);
});

it("ยืนนิ่งแล้วหายใจสลับทุก 700 ms", () => {
  expect(walkFrame("right", 99, false, 0)).toBe(63);
  expect(walkFrame("right", 99, false, 700)).toBe(64);
  expect(walkFrame("right", 99, false, 1400)).toBe(63);
});
