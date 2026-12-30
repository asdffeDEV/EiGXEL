import type { GameMap } from "@mmo/shared";

/** หมายเลขช่องใน tiny-town.png (12 ช่องต่อแถว) */
const GRASS = [0, 0, 0, 0, 1];
/** 16 คือโคนของต้นสูง ต้องวาด TREE_TOP ไว้ช่องบน */
const TREES = [5, 28, 16];
export const TREE_BASE = 16;
export const TREE_TOP = 4;
const FLOWERS = 2;
const PLAZA = 109;
const PLAZA_EDGE = 43;

const at = (map: GameMap, x: number, y: number) =>
  x < 0 || y < 0 || x >= map.width || y >= map.height ? "" : map.tiles[y * map.width + x]!;
/** เลขสุ่มที่ได้ค่าเดิมเสมอสำหรับช่องเดิม */
const noise = (x: number, y: number) => ((x * 73_856_093) ^ (y * 19_349_663)) >>> 3;

export function groundFrame(map: GameMap, x: number, y: number): number {
  const tile = at(map, x, y);
  if (tile === "f") return FLOWERS;
  if (tile === "s" || tile === "O") {
    const inner = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => "sO,".includes(at(map, x + dx!, y + dy!) || "."));
    return inner ? PLAZA : PLAZA_EDGE;
  }
  if (tile === ",") {
    const joins = (dx: number, dy: number) => ",sD".includes(at(map, x + dx, y + dy) || ".");
    // ชุดภาพทางเดินเป็นตาราง 3x3 เริ่มที่ช่อง 12: ขอบด้านที่ไม่ต่อกับทางคือขอบหญ้า
    const column = joins(-1, 0) === joins(1, 0) ? 1 : joins(1, 0) ? 0 : 2;
    const row = joins(0, -1) === joins(0, 1) ? 1 : joins(0, 1) ? 0 : 2;
    return 12 + row * 12 + column;
  }
  return GRASS[noise(x, y) % GRASS.length]!;
}

/** ของที่ตั้งอยู่บนพื้น คืน null ถ้าไม่มี */
export function objectFrame(map: GameMap, x: number, y: number): number | null {
  const tile = at(map, x, y);
  const same = (dx: number, dy: number, group: string) => group.includes(at(map, x + dx, y + dy) || ".");
  switch (tile) {
    case "T":
      return TREES[noise(x, y) % TREES.length]!;
    case "#": {
      const [left, right, up, down] = [same(-1, 0, "#"), same(1, 0, "#"), same(0, -1, "#"), same(0, 1, "#")];
      if (right && down) return 44;
      if (left && down) return 46;
      if (right && up) return 68;
      if (left && up) return 70;
      if (up || down) return 59;
      return left && right ? 81 : right ? 80 : 82;
    }
    case "R":
    case "W":
    case "D": {
      const HOUSE = "RWD";
      const left = !same(-1, 0, HOUSE), right = !same(1, 0, HOUSE);
      let west = x;
      while (HOUSE.includes(at(map, west - 1, y) || ".")) west--;
      const blue = noise(west, 7) % 2 === 0;
      const column = left ? 0 : right ? 2 : 1;
      if (tile === "R") return (blue ? 48 : 52) + (same(0, -1, HOUSE) ? 12 : 0) + column;
      if (tile === "D") return blue ? 89 : 85;
      if (left) return blue ? 76 : 72;
      if (right) return blue ? 79 : 75;
      return blue ? 88 : 84;
    }
    default:
      return null;
  }
}
