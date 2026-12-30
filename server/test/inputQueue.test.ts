import type { MoveInput } from "@mmo/shared";
import { expect, it } from "vitest";
import { InputQueue } from "../src/rooms/inputQueue.ts";

const right = (seq: number): MoveInput => ({ seq, dx: 1, dy: 0 });

it("ส่ง 100 คำสั่งรวดเดียวเดินได้ไม่เกินคิว", () => {
  const queue = new InputQueue();
  for (let i = 1; i <= 100; i++) queue.push(right(i));
  expect(queue.take()).toHaveLength(5);
  let total = 5;
  for (let i = 0; i < 20; i++) total += queue.take().length;
  expect(total).toBe(10);
});

it("ส่งถี่กว่าที่กำหนดต่อเนื่อง ความเร็วเฉลี่ยไม่เกิน 1 ก้าวต่อ tick", () => {
  const queue = new InputQueue();
  let seq = 0, total = 0;
  for (let tick = 0; tick < 200; tick++) {
    for (let i = 0; i < 3; i++) queue.push(right(++seq));
    total += queue.take().length;
  }
  expect(total).toBeLessThanOrEqual(205);
});

it("ส่งทีละก้าวต่อ tick ได้ครบตามลำดับ", () => {
  const queue = new InputQueue();
  const seen: number[] = [];
  for (let i = 1; i <= 30; i++) { queue.push(right(i)); seen.push(...queue.take().map((m) => m.seq)); }
  expect(seen).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
});

it("seq ซ้ำหรือย้อนกลับถูกทิ้ง", () => {
  const queue = new InputQueue();
  for (const seq of [2, 2, 1, 3]) queue.push(right(seq));
  expect(queue.take().map((m) => m.seq)).toEqual([2, 3]);
});
