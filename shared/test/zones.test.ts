import { describe, expect, it } from "vitest";
import { MONSTERS, TILE, ZONES, type GameMap, isBlocked, isZoneId } from "../src/index.ts";

const center = (map: GameMap, i: number) => ({ x: (i % map.width + 0.5) * TILE, y: (Math.floor(i / map.width) + 0.5) * TILE });

/** เดินจริงด้วย hitbox ระหว่างกลางช่อง ไม่ใช่แค่ดูว่าช่องว่าง */
function reachable(map: GameMap): Set<number> {
  const start = Math.floor(map.spawn.y / TILE) * map.width + Math.floor(map.spawn.x / TILE);
  const seen = new Set([start]), queue = [start];
  while (queue.length) {
    const i = queue.pop()!;
    for (const next of [i - 1, i + 1, i - map.width, i + map.width]) {
      if (map.solid[next] === false && !seen.has(next)) { seen.add(next); queue.push(next); }
    }
  }
  return seen;
}

it("รู้จักรหัสพื้นที่ที่มีจริงเท่านั้น", () => {
  expect(["town", "field"].every(isZoneId)).toBe(true);
  expect(["", "x", "toString", "__proto__", null, 1].some(isZoneId)).toBe(false);
});

it("ทุ่งรอบเมืองขนาด 96x64 มีมอนสเตอร์ 34 ตัว ยิ่งไกลประตูเลเวลยิ่งสูง", () => {
  const { field } = ZONES;
  expect(field).toMatchObject({ id: "field", name: "ทุ่งรอบเมือง", width: 96, height: 64 });
  const total = (kind: string) => field.spawns.filter((s) => s.kind === kind).reduce((sum, s) => sum + s.count, 0);
  expect([total("slime"), total("wolf"), total("goblin")]).toEqual([12, 12, 10]);
  const bottom = (kind: string) => Math.max(...field.spawns.filter((s) => s.kind === kind).map((s) => s.y + s.h));
  const top = (kind: string) => Math.min(...field.spawns.filter((s) => s.kind === kind).map((s) => s.y));
  expect(bottom("slime")).toBeLessThan(top("wolf"));
  expect(bottom("wolf")).toBeLessThan(top("goblin"));
});

describe.each(Object.values(ZONES))("$id", (map) => {
  const seen = reachable(map);

  it("ขอบแผนที่ปิดหมด และเดินถึงทุกช่องที่เดินได้", () => {
    map.solid.forEach((solid, i) => {
      const x = i % map.width, y = Math.floor(i / map.width);
      if (x === 0 || y === 0 || x === map.width - 1 || y === map.height - 1) expect(solid, `${x},${y}`).toBe(true);
    });
    expect(map.solid.flatMap((solid, i) => (solid || seen.has(i) ? [] : [`${i % map.width},${Math.floor(i / map.width)}`]))).toEqual([]);
  });

  it("จุดเกิดและปลายทางของทุกประตูเดินได้ และประตูกลับมาที่เดิมได้", () => {
    expect(isBlocked(map, map.spawn.x, map.spawn.y)).toBe(false);
    for (const gate of map.gates) {
      expect([...seen].some((i) => Math.hypot(center(map, i).x - gate.x, center(map, i).y - gate.y) < 2 * TILE)).toBe(true);
      if (!gate.to) continue;
      const target = ZONES[gate.to.zone];
      expect(isBlocked(target, gate.to.x, gate.to.y)).toBe(false);
      expect(target.gates.some((g) => g.to?.zone === map.id && Math.hypot(g.x - gate.to!.x, g.y - gate.to!.y) < 2.5 * TILE)).toBe(true);
    }
  });

  it("ดินและน้ำกว้างอย่างน้อย 2 ช่องทั้งสองแกน", () => {
    const at = (x: number, y: number) => map.tiles[y * map.width + x];
    const thin: string[] = [];
    map.tiles.forEach((tile, i) => {
      if (!",~".includes(tile)) return;
      const x = i % map.width, y = Math.floor(i / map.width);
      const same = (dx: number, dy: number) => at(x + dx, y + dy) === tile || (tile === "," && at(x + dx, y + dy) === "s");
      if ((!same(-1, 0) && !same(1, 0)) || (!same(0, -1) && !same(0, 1))) thin.push(`${x},${y}`);
    });
    expect(thin).toEqual([]);
  });

  it("พื้นที่เกิดของมอนสเตอร์มีที่ว่างพอ เลเวลตรงชนิด และอยู่นอกเขตปลอดภัย", () => {
    for (const { kind, level, count, x, y, w, h } of map.spawns) {
      let free = 0;
      for (let ty = y; ty < y + h; ty++) {
        for (let tx = x; tx < x + w; tx++) {
          const spot = { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
          if (map.safe) expect(Math.hypot(spot.x - map.safe.x, spot.y - map.safe.y), `${kind} ${tx},${ty}`).toBeGreaterThan(map.safe.radius + 16);
          if (!isBlocked(map, spot.x, spot.y)) free++;
        }
      }
      expect(free).toBeGreaterThanOrEqual(count * 8);
      expect(level[0]).toBeGreaterThanOrEqual(MONSTERS[kind].levels[0]);
      expect(level[1]).toBeLessThanOrEqual(MONSTERS[kind].levels[1]);
    }
  });
});
