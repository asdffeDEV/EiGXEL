import type { Rgb } from "./themes/types.ts";

/** มืดสุดที่ยังแยกพื้นกับกำแพงได้ ใช้กับทุกธีม */
const DARKEST: Rgb = [0.18, 0.2, 0.27];
const BRIGHTEST: Rgb = [0.6, 0.64, 0.78];

/** แสงพื้นฐานตามแถบความสว่าง 0-100 โดย 50 คือค่าของธีม */
export function ambientFor(target: Rgb, brightness: number): Rgb {
  const channel = (i: 0 | 1 | 2) => {
    const middle = Math.max(target[i], DARKEST[i]);
    const [from, to, part] = brightness <= 50 ? [DARKEST[i], middle, brightness / 50] : [middle, Math.max(middle, BRIGHTEST[i]), brightness / 50 - 1];
    return from + (to - from) * part;
  };
  return [channel(0), channel(1), channel(2)];
}

/** ตัวคูณแสงของไฟที่วูบไหว 0.92-1.08 */
export function flicker(now: number, seed: number): number {
  return 1 + 0.05 * Math.sin(now / 130 + seed * 2.4) + 0.03 * Math.sin(now / 47 + seed * 5.1);
}

export const toColor = ([r, g, b]: Rgb): number => (Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255);
