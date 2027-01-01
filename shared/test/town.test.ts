import { describe, expect, it } from "vitest";
import { GATE_RANGE, TILE, TOWN, ZONES, buildMap, distance, isBlocked } from "../src/index.ts";

const at = (x: number, y: number) => TOWN.tiles[y * TOWN.width + x];
const count = (type: string) => TOWN.objects.filter((o) => o.type === type).length;
function reachable(): Set<number> {
  const start = Math.floor(TOWN.spawn.y / TILE) * TOWN.width + Math.floor(TOWN.spawn.x / TILE);
  const seen = new Set([start]), queue = [start];
  while (queue.length) {
    const i = queue.pop()!;
    for (const next of [i - 1, i + 1, i - TOWN.width, i + TOWN.width]) {
      if (TOWN.solid[next] === false && !seen.has(next)) { seen.add(next); queue.push(next); }
    }
  }
  return seen;
}

describe("TOWN", () => {
  it("เมืองขนาด 48x36 ชื่อเมืองปราสาทหมอก รหัส town", () => {
    expect(TOWN).toMatchObject({ id: "town", name: "เมืองปราสาทหมอก", width: 48, height: 36 });
  });

  it("ขอบแผนที่เดินผ่านไม่ได้ทั้งหมด", () => {
    const edge = TOWN.solid.filter((_, i) => {
      const x = i % TOWN.width, y = Math.floor(i / TOWN.width);
      return x === 0 || y === 0 || x === TOWN.width - 1 || y === TOWN.height - 1;
    });
    expect(edge.every(Boolean)).toBe(true);
  });

  it("จากจุดเกิดเดินถึงทุกช่องที่เดินได้", () => {
    expect(isBlocked(TOWN, TOWN.spawn.x, TOWN.spawn.y)).toBe(false);
    const seen = reachable();
    const lost = TOWN.solid.flatMap((solid, i) => (solid || seen.has(i) ? [] : [`${i % TOWN.width},${Math.floor(i / TOWN.width)}`]));
    expect(lost).toEqual([]);
  });

  it("ดินและน้ำกว้างอย่างน้อย 2 ช่องทั้งสองแกน", () => {
    const thin: string[] = [];
    for (let y = 0; y < TOWN.height; y++) {
      for (let x = 0; x < TOWN.width; x++) {
        const tile = at(x, y)!;
        if (!",~".includes(tile)) continue;
        // ดินที่ชนลานหินถือว่าต่อเนื่องกัน
        const same = (dx: number, dy: number) => at(x + dx, y + dy) === tile || (tile === "," && at(x + dx, y + dy) === "s");
        if ((!same(-1, 0) && !same(1, 0)) || (!same(0, -1) && !same(0, 1))) thin.push(`${x},${y}`);
      }
    }
    expect(thin).toEqual([]);
  });

  it("ทางขวาของจุดเกิดโล่งอย่างน้อย 3 ช่อง", () => {
    for (let dx = 0; dx <= 3 * TILE; dx += 4) expect(isBlocked(TOWN, TOWN.spawn.x + dx, TOWN.spawn.y)).toBe(false);
  });

  it("มีสถานที่สำคัญครบ", () => {
    expect([count("castle"), count("tower"), count("fountain"), count("gate")]).toEqual([1, 1, 1, 1]);
    expect(count("house")).toBeGreaterThanOrEqual(3);
    expect(count("grave")).toBeGreaterThanOrEqual(6);
    expect(TOWN.gates).toHaveLength(2);
  });

  it("เดินไปถึงหน้าประตูแต่ละแห่งในระยะ 2 ช่อง", () => {
    const seen = [...reachable()];
    for (const gate of TOWN.gates) {
      expect(seen.some((i) => Math.hypot((i % TOWN.width + 0.5) * TILE - gate.x, (Math.floor(i / TOWN.width) + 0.5) * TILE - gate.y) <= 2 * TILE)).toBe(true);
    }
  });

  it("จุดพ่อค้าเดินถึงได้จากจุดเกิด ไม่ทับระยะประตู และทุ่งไม่มีร้าน", () => {
    const shop = TOWN.shop!;
    expect(reachable().has(Math.floor(shop.y / TILE) * TOWN.width + Math.floor(shop.x / TILE))).toBe(true);
    for (const gate of TOWN.gates) expect(distance(gate, shop)).toBeGreaterThan(GATE_RANGE * 2);
    expect(ZONES.field.shop).toBeUndefined();
  });

  it("แท่นตื่นพลังเดินไปใช้ได้ และอยู่คนละระยะกับพ่อค้าและประตู ทุ่งไม่มีแท่น", () => {
    const altar = TOWN.altar!;
    expect(count("altar")).toBe(1);
    expect([...reachable()].some((i) => distance({ x: (i % TOWN.width + 0.5) * TILE, y: (Math.floor(i / TOWN.width) + 0.5) * TILE }, altar) < GATE_RANGE / 2)).toBe(true);
    for (const other of [...TOWN.gates, TOWN.shop!]) expect(distance(other, altar)).toBeGreaterThan(GATE_RANGE * 2);
    expect(ZONES.field.altar).toBeUndefined();
  });

  it("ทั่งเดินไปใช้ได้ และอยู่คนละระยะกับจุดอื่นที่กด E", () => {
    const anvil = TOWN.anvil!;
    expect([count("anvil"), count("forge")]).toEqual([1, 1]);
    expect([...reachable()].some((i) => distance({ x: (i % TOWN.width + 0.5) * TILE, y: (Math.floor(i / TOWN.width) + 0.5) * TILE }, anvil) < GATE_RANGE / 2)).toBe(true);
    for (const other of [...TOWN.gates, TOWN.shop!, TOWN.altar!]) expect(distance(other, anvil)).toBeGreaterThan(GATE_RANGE * 2);
    expect(ZONES.field.anvil).toBeUndefined();
  });

  it("ลานหินมีที่ว่าง 6x4 ช่องให้ร้านและคนมุง", () => {
    const free = (x: number, y: number) => at(x, y) === "s" && !TOWN.solid[y * TOWN.width + x];
    const fits = TOWN.tiles.some((_, i) => {
      const x = i % TOWN.width, y = Math.floor(i / TOWN.width);
      return Array.from({ length: 24 }, (_, k) => free(x + (k % 6), y + Math.floor(k / 6))).every(Boolean);
    });
    expect(fits).toBe(true);
  });
});

describe("buildMap", () => {
  const def = { id: "town" as const, name: "x", theme: "x", rows: ["....", "....", "...."], objects: [], lights: [], gates: [], spawn: { x: 0, y: 0 } };
  it("ปฏิเสธของที่ทับกัน อยู่นอกแผนที่ หรือแถวไม่เท่ากัน", () => {
    expect(() => buildMap({ ...def, objects: [{ type: "fountain", x: 0, y: 1 }, { type: "barrel", x: 1, y: 0 }] })).toThrow("ทับ");
    expect(() => buildMap({ ...def, objects: [{ type: "fountain", x: 3, y: 1 }] })).toThrow("นอกแผนที่");
    expect(() => buildMap({ ...def, rows: ["..", "."] })).toThrow("ไม่เท่ากัน");
  });

  it("ของและน้ำเดินผ่านไม่ได้ พื้นอื่นเดินได้", () => {
    const map = buildMap({ ...def, rows: [".,s~"], objects: [{ type: "barrel", x: 0, y: 0 }] });
    expect(map.solid).toEqual([true, false, false, true]);
  });
});
