import { describe, expect, it } from "vitest";
import { type GameMap, TILE, TOWN, isBlocked, stepMove } from "../src/index.ts";

function room(solidAt: (tx: number, ty: number) => boolean = () => false): GameMap {
  const width = 20, height = 20;
  const solid = Array.from({ length: width * height }, (_, i) => solidAt(i % width, Math.floor(i / width)));
  return { id: "t", name: "t", width, height, solid, tiles: solid.map(() => "."), spawn: { x: 80, y: 80 } };
}
const OPEN = room();

describe("stepMove", () => {
  it("เดินตรง 4 พิกเซลต่อ tick", () => {
    expect(stepMove(OPEN, { x: 80, y: 80 }, 1, 0)).toEqual({ x: 84, y: 80 });
  });

  it("เดินเฉียงไม่เร็วกว่าเดินตรง", () => {
    const p = stepMove(OPEN, { x: 80, y: 80 }, 1, 1);
    expect(Math.hypot(p.x - 80, p.y - 80)).toBeCloseTo(4, 5);
  });

  it("ชนกำแพงขวาแล้วยังไถลลงได้", () => {
    const walled = room((tx) => tx === 6); // กำแพงเริ่มที่ x=96
    const p = stepMove(walled, { x: 90, y: 80 }, 1, 1);
    expect(p.x).toBe(90);
    expect(p.y).toBeGreaterThan(80);
  });

  it("ออกนอกแผนที่ไม่ได้", () => {
    expect(isBlocked(OPEN, -1, 80)).toBe(true);
    expect(isBlocked(OPEN, 80, 20 * TILE)).toBe(true);
    expect(stepMove(OPEN, { x: 5, y: 80 }, -1, 0)).toEqual({ x: 5, y: 80 });
  });
});

describe("TOWN", () => {
  it("มีขนาด 40x30 และข้อมูลครบทุกช่อง", () => {
    expect([TOWN.width, TOWN.height]).toEqual([40, 30]);
    expect(TOWN.tiles).toHaveLength(1200);
    expect(TOWN.solid).toHaveLength(1200);
  });

  it("จุดเกิดไม่ชน และเดินถึงทุกช่องที่เดินได้", () => {
    expect(isBlocked(TOWN, TOWN.spawn.x, TOWN.spawn.y)).toBe(false);
    const start = Math.floor(TOWN.spawn.y / TILE) * TOWN.width + Math.floor(TOWN.spawn.x / TILE);
    const seen = new Set([start]);
    const queue = [start];
    while (queue.length) {
      const i = queue.pop()!;
      for (const next of [i - 1, i + 1, i - TOWN.width, i + TOWN.width]) {
        if (TOWN.solid[next] === false && !seen.has(next)) { seen.add(next); queue.push(next); }
      }
    }
    expect(seen.size).toBe(TOWN.solid.filter((s) => !s).length);
  });
});
