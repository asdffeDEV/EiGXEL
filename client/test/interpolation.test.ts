import { expect, it } from "vitest";
import { Interpolator } from "../src/game/interpolation.ts";

it("หน่วง 100 ms และได้ค่ากลางระหว่างสองจุด", () => {
  const i = new Interpolator();
  i.push({ x: 0, y: 0 }, 1000);
  i.push({ x: 4, y: 8 }, 1050);
  expect(i.at(1125)).toEqual({ x: 2, y: 4 });
});

it("ไม่เลยจุดล่าสุด และก่อนจุดแรกอยู่ที่จุดแรก", () => {
  const i = new Interpolator();
  i.push({ x: 1, y: 1 }, 1000);
  expect(i.at(1000)).toEqual({ x: 1, y: 1 });
  i.push({ x: 5, y: 1 }, 1050);
  expect(i.at(9999)).toEqual({ x: 5, y: 1 });
});

it("ยืนนิ่งนานแล้วเริ่มเดิน ภาพไม่กระโดด", () => {
  const i = new Interpolator();
  i.push({ x: 0, y: 0 }, 0);
  i.push({ x: 4, y: 0 }, 10_000);
  expect(i.at(10_000)).toEqual({ x: 0, y: 0 });
  expect(i.at(10_075).x).toBeCloseTo(2);
});
