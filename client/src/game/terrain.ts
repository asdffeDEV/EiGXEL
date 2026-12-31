import type { GameMap } from "@mmo/shared";
import type { Theme } from "./themes/types.ts";

/** เลขสุ่มที่ได้ค่าเดิมเสมอสำหรับช่องเดิม */
export const noise = (x: number, y: number) => ((x * 73_856_093) ^ (y * 19_349_663)) >>> 3;

/**
 * เลขช่องในแผ่นพื้นแบบ LPC (3 คอลัมน์): 6-14 ขอบ 3x3, 15-17 เนื้อเต็ม, 1 2 4 5 มุมใน
 * same บอกว่าช่องข้างเคียงเป็นพื้นเดียวกันหรือไม่
 */
export function edgeFrame(same: (dx: number, dy: number) => boolean, variant = 0): number {
  const row = !same(0, -1) ? 0 : !same(0, 1) ? 2 : 1;
  const column = !same(-1, 0) ? 0 : !same(1, 0) ? 2 : 1;
  if (row !== 1 || column !== 1) return 6 + row * 3 + column;
  if (!same(1, 1)) return 1;
  if (!same(-1, 1)) return 2;
  if (!same(1, -1)) return 4;
  if (!same(-1, -1)) return 5;
  return 15 + variant;
}

/** ส่วนใหญ่เป็นเนื้อเรียบ มีลายบ้าง */
const fill = (x: number, y: number) => [0, 0, 1, 2][noise(x, y) % 4]!;

export interface TileDraw { url: string; frame: number; columns: number; x: number; y: number }

/** ลำดับการปูพื้นทั้งแผนที่ จากล่างขึ้นบน */
export function groundPlan(map: GameMap, theme: Theme): TileDraw[] {
  const plan: TileDraw[] = [];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      plan.push({ url: theme.base, frame: 15 + fill(x, y), columns: 3, x, y });
      const art = theme.ground[map.tiles[y * map.width + x]!];
      if (!art) continue;
      if (!art.edged) {
        plan.push({ url: art.url, frame: (y % 2) * 2 + (x % 2), columns: 2, x, y });
        continue;
      }
      const same = (dx: number, dy: number) => {
        const [tx, ty] = [x + dx, y + dy];
        return tx >= 0 && ty >= 0 && tx < map.width && ty < map.height && art.joins.includes(map.tiles[ty * map.width + tx]!);
      };
      plan.push({ url: art.url, frame: edgeFrame(same, fill(x, y)), columns: 3, x, y });
    }
  }
  return plan;
}
