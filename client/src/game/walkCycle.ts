const COLUMNS = 9;
const ROWS = ["up", "left", "down", "right"];
const STEPS = 8;
/** ระยะต่อหนึ่งภาพ ครบรอบก้าวทุก 32 หน่วย (2 ช่อง) */
const STEP_DISTANCE = 4;
const BREATH_MS = 700;
const HURT_FRAMES = 6;

export const rowOf = (facing: string) => (ROWS.includes(facing) ? ROWS.indexOf(facing) : 2);

/** เลขช่องในแผ่นตัวละคร: แถว 0-3 เดิน, แถว 4-7 ยืน */
export function walkFrame(facing: string, distance: number, walking: boolean, now: number, columns = COLUMNS): number {
  const row = rowOf(facing);
  if (!walking) return (row + 4) * columns + (Math.floor(now / BREATH_MS) % 2);
  return row * columns + 1 + (Math.floor(distance / STEP_DISTANCE) % STEPS);
}

/** แถว 12 ล้ม แล้วค้างภาพสุดท้าย */
export const hurtFrame = (elapsedMs: number, columns = COLUMNS): number => 12 * columns + Math.min(HURT_FRAMES - 1, Math.floor(elapsedMs / 100));
