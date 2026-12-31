import type { Vec } from "../movement.ts";

export const distance = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);

/** เป้าหมายเป็นวงกลมรัศมี radius โดนเมื่อส่วนใดส่วนหนึ่งอยู่ในรูปพัด */
export function inArc(from: Vec, angle: number, arc: number, range: number, target: Vec, radius: number): boolean {
  const away = distance(from, target);
  if (away > range + radius) return false;
  if (away <= radius) return true;
  const turn = Math.atan2(target.y - from.y, target.x - from.x) - angle;
  const off = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
  return off <= arc / 2 + Math.asin(radius / away);
}
