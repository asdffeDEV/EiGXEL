import { type Job, LEAP } from "./combat/jobs.ts";
import { HITBOX, TICK_RATE, TILE, WALK_SPEED } from "./constants.ts";
import type { MoveInput } from "./protocol.ts";

export type Vec = { x: number; y: number };

/** ส่วนของแผนที่ที่ใช้คำนวณการเดิน หน่วยเป็นช่อง */
export interface Grid { width: number; height: number; solid: boolean[] }

/** x,y คือกึ่งกลาง hitbox ที่เท้า */
export function isBlocked(map: Grid, x: number, y: number): boolean {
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

/** ขยับแยกแกน x/y เพื่อให้ไถลตามกำแพงได้ */
export function slide(blocked: (x: number, y: number) => boolean, pos: Vec, vx: number, vy: number): Vec {
  const next = { x: pos.x, y: pos.y };
  if (vx !== 0 && !blocked(next.x + vx, next.y)) next.x += vx;
  if (vy !== 0 && !blocked(next.x, next.y + vy)) next.y += vy;
  return next;
}

/** เดินหนึ่ง tick ใช้ทั้งเซิร์ฟเวอร์และไคลเอนต์ */
export function stepMove(map: Grid, pos: Vec, dx: number, dy: number): Vec {
  const length = Math.hypot(dx, dy);
  if (length === 0) return { x: pos.x, y: pos.y };
  const step = WALK_SPEED / TICK_RATE / length;
  return slide((x, y) => isBlocked(map, x, y), pos, dx * step, dy * step);
}

/** พุ่งทีละเท่านี้ */
const SUBSTEP = 4;

/** หนึ่งก้าวของผู้เล่น พุ่งทีละช่วงสั้นๆ เพื่อไม่ให้ข้ามกำแพงบาง */
export function stepInput(map: Grid, pos: Vec, { dx, dy, dash }: Pick<MoveInput, "dx" | "dy" | "dash">, job: Job = "sword"): Vec {
  if (dash === undefined) return stepMove(map, pos, dx, dy);
  const { step } = LEAP[job];
  let next = pos;
  for (let done = 0; done < step; done += SUBSTEP) next = slide((x, y) => isBlocked(map, x, y), next, Math.cos(dash) * SUBSTEP, Math.sin(dash) * SUBSTEP);
  return next;
}

/** ทิศของภาพจากมุมหรือเวกเตอร์ */
export function facingOf(dx: number, dy: number): "up" | "down" | "left" | "right" {
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? "right" : "left";
  return dy > 0 ? "down" : "up";
}
