import { TILE, type Vec, distance } from "@mmo/shared";

export interface Ground { width: number; height: number; blocked: (x: number, y: number) => boolean }

/** เดินตรงจากจุดหนึ่งไปอีกจุดได้โดยไม่ชน */
export function clearLine({ blocked }: Ground, from: Vec, to: Vec): boolean {
  const steps = Math.ceil(distance(from, to) / 4);
  for (let i = 1; i <= steps; i++) {
    if (blocked(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps)) return false;
  }
  return true;
}

/** ทางสั้นสุดทีละช่อง (กึ่งกลางช่อง ไม่รวมช่องเริ่ม) ว่างเปล่าเมื่อไปไม่ถึง */
export function findPath({ width, height, blocked }: Ground, from: Vec, to: Vec): Vec[] {
  const tile = (p: Vec) => Math.floor(p.y / TILE) * width + Math.floor(p.x / TILE);
  const center = (i: number): Vec => ({ x: ((i % width) + 0.5) * TILE, y: (Math.floor(i / width) + 0.5) * TILE });
  const [start, goal] = [tile(from), tile(to)];
  // ค้นจากปลายทางย้อนมา จึงไล่ทางไปข้างหน้าได้เลย
  const next = new Map<number, number>([[goal, goal]]);
  const queue = [goal];
  for (let head = 0; head < queue.length && !next.has(start); head++) {
    const i = queue[head]!;
    const x = i % width, y = Math.floor(i / width);
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
      const n = ny * width + nx;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height || next.has(n)) continue;
      const at = center(n);
      if (n !== start && blocked(at.x, at.y)) continue;
      next.set(n, i);
      queue.push(n);
    }
  }
  const path: Vec[] = [];
  if (!next.has(start)) return path;
  for (let i = start; i !== goal;) {
    i = next.get(i)!;
    path.push(center(i));
  }
  return path;
}
