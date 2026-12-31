import { BASIC_ATTACK, MONSTERS } from "@mmo/shared";
import { beforeEach, expect, it, vi } from "vitest";
import { AUTO_IDLE_MS, AutoAttack } from "../src/game/autoAttack.ts";

let page: EventTarget, clock: number, auto: AutoAttack;
const changed = vi.fn(), stopped = vi.fn();
beforeEach(() => {
  page = new EventTarget();
  clock = 0;
  changed.mockClear();
  stopped.mockClear();
  auto = new AutoAttack(false, changed, page, () => clock);
  auto.onStop(stopped);
});
const me = { x: 100, y: 100 };
const slime = (x: number, y: number) => ({ kind: "slime" as const, x, y });
const reach = BASIC_ATTACK.range + MONSTERS.slime.radius;

it("ปิดอยู่ไม่ฟัน เปิดแล้วหันไปหาตัวที่ใกล้ที่สุดในระยะฟัน", () => {
  expect(auto.target(me, [slime(110, 100)])).toBeUndefined();
  auto.toggle();
  expect(changed).toHaveBeenLastCalledWith(true);
  expect(auto.target(me, [slime(125, 100), slime(100, 110), slime(100, 300)])).toBeCloseTo(Math.PI / 2, 5);
});

it("ระยะตรงกับที่เซิร์ฟเวอร์คิดดาเมจ นอกระยะไม่ฟันเปล่า", () => {
  auto.toggle();
  expect(auto.target(me, [slime(100 + reach, 100)])).toBeCloseTo(0, 5);
  expect(auto.target(me, [slime(100 + reach + 1, 100)])).toBeUndefined();
  expect(auto.target(me, [])).toBeUndefined();
});

it("ไม่แตะเมาส์หรือคีย์บอร์ดครบ 2 นาทีแล้วปิดเอง ขยับก่อนครบเริ่มนับใหม่", () => {
  auto.toggle();
  clock = AUTO_IDLE_MS - 1;
  page.dispatchEvent(new Event("pointermove"));
  clock += AUTO_IDLE_MS - 1;
  expect(auto.target(me, [slime(110, 100)])).toBeDefined();
  clock += 1;
  expect(auto.target(me, [slime(110, 100)])).toBeUndefined();
  expect(auto.on).toBe(false);
  expect(changed).toHaveBeenLastCalledWith(false);
});

it("เปิดแชตหรือสลับหน้าต่างแล้วสั่งหยุดทันที กลับมาแล้วฟันต่อโดยไม่ต้องเปิดใหม่", () => {
  auto.toggle();
  auto.enabled = false;
  expect(stopped).toHaveBeenCalledTimes(1);
  expect(auto.target(me, [slime(110, 100)])).toBeUndefined();
  auto.enabled = true;
  expect(auto.target(me, [slime(110, 100)])).toBeDefined();
  page.dispatchEvent(new Event("blur"));
  expect(stopped).toHaveBeenCalledTimes(2);
  page.dispatchEvent(new Event("pointermove"));
  expect(auto.target(me, [slime(110, 100)])).toBeUndefined();
  page.dispatchEvent(new Event("focus"));
  expect(auto.target(me, [slime(110, 100)])).toBeDefined();
  expect(auto.on).toBe(true);
});
