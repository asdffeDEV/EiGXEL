import { HITBOX, TICK_RATE, TILE, WALK_SPEED } from "./constants.ts";

export type Vec = { x: number; y: number };

export interface GameMap {
  id: string;
  name: string;
  /** หน่วยเป็นช่อง */
  width: number;
  height: number;
  solid: boolean[];
  tiles: string[];
  /** หน่วยเป็นพิกเซล */
  spawn: Vec;
}

/** x,y คือกึ่งกลาง hitbox ที่เท้า */
export function isBlocked(map: GameMap, x: number, y: number): boolean {
  const left = Math.floor((x - HITBOX.w / 2) / TILE);
  const right = Math.ceil((x + HITBOX.w / 2) / TILE) - 1;
  const top = Math.floor((y - HITBOX.h / 2) / TILE);
  const bottom = Math.ceil((y + HITBOX.h / 2) / TILE) - 1;
  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) {
      if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return true;
      if (map.solid[ty * map.width + tx]) return true;
    }
  }
  return false;
}

/** เดินหนึ่ง tick แยกแกน x/y เพื่อให้ไถลตามกำแพงได้ ใช้ทั้งเซิร์ฟเวอร์และไคลเอนต์ */
export function stepMove(map: GameMap, pos: Vec, dx: number, dy: number): Vec {
  const length = Math.hypot(dx, dy);
  if (length === 0) return { x: pos.x, y: pos.y };
  const step = WALK_SPEED / TICK_RATE / length;
  const next = { x: pos.x, y: pos.y };
  if (!isBlocked(map, next.x + dx * step, next.y)) next.x += dx * step;
  if (!isBlocked(map, next.x, next.y + dy * step)) next.y += dy * step;
  return next;
}
