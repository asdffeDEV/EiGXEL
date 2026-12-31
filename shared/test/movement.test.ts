import { describe, expect, it } from "vitest";
import { DASH, type Grid, TILE, ZONES, isBlocked, stepInput, stepMove } from "../src/index.ts";

function room(solidAt: (tx: number, ty: number) => boolean = () => false): Grid {
  const width = 20, height = 20;
  const solid = Array.from({ length: width * height }, (_, i) => solidAt(i % width, Math.floor(i / width)));
  return { width, height, solid };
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

describe("stepInput", () => {
  const dash = (map: Grid, from: { x: number; y: number }, angle: number) => {
    const trail = [from];
    for (let i = 0; i < DASH.ticks; i++) trail.push(stepInput(map, trail.at(-1)!, { dx: 0, dy: 0, dash: angle }));
    return trail;
  };

  it("ไม่มี dash เดินเหมือน stepMove และพุ่งในที่โล่งได้ 64 หน่วย", () => {
    expect(stepInput(OPEN, { x: 80, y: 80 }, { dx: 1, dy: 1 })).toEqual(stepMove(OPEN, { x: 80, y: 80 }, 1, 1));
    expect(dash(OPEN, { x: 80, y: 80 }, 0).at(-1)).toEqual({ x: 144, y: 80 });
    const end = dash(OPEN, { x: 80, y: 80 }, Math.PI / 4).at(-1)!;
    expect(Math.hypot(end.x - 80, end.y - 80)).toBeCloseTo(64, 5);
  });

  it("กำแพงหนาหนึ่งช่องพุ่งไม่ทะลุ", () => {
    const walled = room((tx) => tx === 6);
    expect(dash(walled, { x: 85, y: 80 }, 0).at(-1)!.x).toBeLessThan(96);
  });

  it.each(Object.values(ZONES))("พุ่งจากทุกช่องของ $id ทั้ง 16 มุม ไม่เคยจบในที่ที่เดินไม่ได้หรือข้ามกำแพง", (map) => {
    const bad: string[] = [];
    map.solid.forEach((solid, i) => {
      if (solid) return;
      const from = { x: (i % map.width + 0.5) * TILE, y: (Math.floor(i / map.width) + 0.5) * TILE };
      for (let k = 0; k < 16; k++) {
        const trail = dash(map, from, (k * Math.PI) / 8);
        // จุดกลางของแต่ละก้าวต้องเดินได้ด้วย ไม่ใช่แค่ปลายทาง
        const ok = trail.slice(1).every((p) => !isBlocked(map, p.x, p.y))
          && trail.slice(1).every((p, n) => Math.hypot(p.x - trail[n]!.x, p.y - trail[n]!.y) <= DASH.step + 0.001);
        if (!ok) bad.push(`${from.x},${from.y} มุม ${k}`);
      }
    });
    expect(bad).toEqual([]);
  });
});
