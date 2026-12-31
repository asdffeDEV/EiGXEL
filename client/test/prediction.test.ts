import { DASH, type Grid, stepInput, stepMove } from "@mmo/shared";
import { expect, it } from "vitest";
import { Predictor } from "../src/game/prediction.ts";

const MAP: Grid = { width: 20, height: 20, solid: Array(400).fill(false) };
const start = { x: 80, y: 80 };

it("เดินล่วงหน้าทันทีและออก seq ต่อเนื่อง ยืนนิ่งไม่ส่งอะไร", () => {
  const p = new Predictor(MAP, start);
  expect(p.tick(1, 0)).toEqual({ seq: 1, dx: 1, dy: 0 });
  expect(p.tick(0, 0)).toBeNull();
  expect(p.tick(1, 0)).toEqual({ seq: 2, dx: 1, dy: 0 });
  expect(p.renderPosition(1)).toEqual({ x: 88, y: 80 });
});

it("เลื่อนภาพระหว่าง tick", () => {
  const p = new Predictor(MAP, start);
  p.tick(1, 0);
  expect(p.renderPosition(0)).toEqual({ x: 80, y: 80 });
  expect(p.renderPosition(0.5)).toEqual({ x: 82, y: 80 });
  p.tick(0, 0);
  expect(p.renderPosition(0.5)).toEqual({ x: 84, y: 80 });
});

it("เซิร์ฟเวอร์ยืนยันตรงกันแล้วตำแหน่งไม่ขยับ", () => {
  const p = new Predictor(MAP, start);
  for (let i = 0; i < 5; i++) p.tick(1, 0);
  p.reconcile({ x: 92, y: 80 }, 3);
  expect(p.renderPosition(0)).toEqual({ x: 96, y: 80 });
  expect(p.renderPosition(1)).toEqual({ x: 100, y: 80 });
});

it("เซิร์ฟเวอร์แก้ตำแหน่งแล้วบวกก้าวที่ยังไม่ยืนยัน", () => {
  const p = new Predictor(MAP, start);
  for (let i = 0; i < 5; i++) p.tick(1, 0);
  p.reconcile({ x: 80, y: 100 }, 3);
  let expected = { x: 80, y: 100 };
  for (let i = 0; i < 2; i++) expected = stepMove(MAP, expected, 1, 0);
  expect(p.renderPosition(1)).toEqual(expected);
});

it("คำสั่งที่หายระหว่างทางไม่ทำให้ตำแหน่งเพี้ยนค้าง", () => {
  const p = new Predictor(MAP, start);
  p.reconcile(start, 0);
  p.tick(1, 0);
  for (let i = 0; i < 20; i++) p.tick(0, 0);
  expect(p.renderPosition(1)).toEqual(start);
});

it("เริ่ม seq ต่อจากที่เซิร์ฟเวอร์มีอยู่", () => {
  expect(new Predictor(MAP, start, 7).tick(1, 0)?.seq).toBe(8);
});

it("พุ่งล่วงหน้าตรงกับที่เซิร์ฟเวอร์คำนวณ และถูกดึงกลับเมื่อเซิร์ฟเวอร์ไม่ให้พุ่ง", () => {
  const p = new Predictor(MAP, start);
  let server = start;
  for (let i = 0; i < DASH.ticks; i++) {
    const input = p.tick(0, 1, 0)!;
    expect(input).toEqual({ seq: i + 1, dx: 0, dy: 1, dash: 0 });
    server = stepInput(MAP, server, input);
  }
  expect(p.renderPosition(1)).toEqual({ x: 144, y: 80 });
  p.reconcile(server, 4);
  expect(p.renderPosition(1)).toEqual({ x: 144, y: 80 });

  const refused = new Predictor(MAP, start);
  for (let i = 0; i < DASH.ticks; i++) refused.tick(0, 1, 0);
  refused.reconcile({ x: 80, y: 96 }, 4);
  expect(refused.renderPosition(1)).toEqual({ x: 80, y: 96 });
});
