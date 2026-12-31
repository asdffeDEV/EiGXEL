import { expect, it } from "vitest";
import { inArc } from "../src/index.ts";

const rad = (deg: number) => (deg * Math.PI) / 180;
const at = (deg: number, distance: number) => ({ x: 100 + Math.cos(rad(deg)) * distance, y: 100 + Math.sin(rad(deg)) * distance });
const hits = (aim: number, target: { x: number; y: number }, radius = 0) => inArc({ x: 100, y: 100 }, rad(aim), rad(120), 26, target, radius);

it("โดนเฉพาะในมุมและระยะ", () => {
  expect(hits(0, at(59, 20))).toBe(true);
  expect(hits(0, at(61, 20))).toBe(false);
  expect(hits(0, at(0, 27))).toBe(false);
});

it("มุมฟันนับข้ามเส้น ±180° และมุมที่ส่งมาเกินรอบ", () => {
  expect(hits(170, at(-170, 20))).toBe(true);
  expect(hits(-170, at(170, 20))).toBe(true);
  expect(hits(360 * 3 + 10, at(0, 20))).toBe(true);
  expect(hits(180, at(0, 20))).toBe(false);
});

it("นับขอบตัวมอนสเตอร์ และตัวที่ทับกันอยู่โดนทุกทิศ", () => {
  expect(hits(0, at(0, 32), 8)).toBe(true);
  expect(hits(0, at(70, 20), 8)).toBe(true);
  expect(hits(0, at(180, 5), 8)).toBe(true);
  expect(hits(0, at(180, 20), 8)).toBe(false);
});
