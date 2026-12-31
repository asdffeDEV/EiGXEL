import { afterEach, expect, it, vi } from "vitest";
import { ambientFor, flicker } from "../src/game/lighting.ts";
import { loadBrightness, saveBrightness } from "../src/ui/brightness.ts";

const MIST = [0.27, 0.31, 0.43] as const;
const near = (actual: readonly number[], expected: number[]) => actual.forEach((v, i) => expect(v).toBeCloseTo(expected[i]!, 6));

it("ความสว่างค่ากลางคือสีของธีม และไม่มืดกว่าค่าต่ำสุดแม้ธีมดำสนิท", () => {
  near(ambientFor(MIST, 50), [0.27, 0.31, 0.43]);
  near(ambientFor(MIST, 0), [0.18, 0.2, 0.27]);
  near(ambientFor(MIST, 100), [0.6, 0.64, 0.78]);
  for (const brightness of [0, 25, 50]) {
    ambientFor([0, 0, 0], brightness).forEach((v, i) => expect(v).toBeGreaterThanOrEqual([0.18, 0.2, 0.27][i]!));
  }
});

it("ไฟวูบไม่เกินช่วงที่กำหนด และแต่ละดวงไม่พร้อมกัน", () => {
  const a = Array.from({ length: 200 }, (_, i) => flicker(i * 50, 1));
  const b = Array.from({ length: 200 }, (_, i) => flicker(i * 50, 2));
  expect(Math.min(...a, ...b)).toBeGreaterThanOrEqual(0.92);
  expect(Math.max(...a, ...b)).toBeLessThanOrEqual(1.08);
  expect(a).not.toEqual(b);
});

afterEach(() => vi.unstubAllGlobals());
const store = (value: string | null) => vi.stubGlobal("localStorage", { getItem: () => value, setItem: vi.fn() });

it("จำค่าความสว่าง และใช้ค่ากลางเมื่อค่าเสียหรืออ่านไม่ได้", () => {
  store("80");
  expect(loadBrightness()).toBe(80);
  store("0");
  expect(loadBrightness()).toBe(0);
  for (const bad of [null, "", "abc", "-5", "500"]) { store(bad); expect(loadBrightness()).toBe(50); }
  vi.stubGlobal("localStorage", { getItem() { throw new Error("ปิดอยู่"); }, setItem() { throw new Error("ปิดอยู่"); } });
  expect(loadBrightness()).toBe(50);
  expect(() => saveBrightness(70)).not.toThrow();
});
