const COLUMNS = 9;
const ROWS = ["up", "left", "down", "right"];
const STEPS = 8;
/** ระยะต่อหนึ่งภาพ ครบรอบก้าวทุก 32 หน่วย (2 ช่อง) */
const STEP_DISTANCE = 4;
const BREATH_MS = 700;
const POSE_FRAMES = 6;

const rowOf = (facing: string) => (ROWS.includes(facing) ? ROWS.indexOf(facing) : 2);

/** เลขช่องในแผ่นอัศวิน: แถว 0-3 เดิน, แถว 4-7 ยืน */
export function walkFrame(facing: string, distance: number, walking: boolean, now: number): number {
  const row = rowOf(facing);
  if (!walking) return (row + 4) * COLUMNS + (Math.floor(now / BREATH_MS) % 2);
  return row * COLUMNS + 1 + (Math.floor(distance / STEP_DISTANCE) % STEPS);
}

/** แถว 8-11 ฟัน progress 0-1 */
export const slashFrame = (facing: string, progress: number): number =>
  (8 + rowOf(facing)) * COLUMNS + Math.min(POSE_FRAMES - 1, Math.floor(progress * POSE_FRAMES));

/** แถว 12 ล้ม แล้วค้างภาพสุดท้าย */
export const hurtFrame = (elapsedMs: number): number => 12 * COLUMNS + Math.min(POSE_FRAMES - 1, Math.floor(elapsedMs / 100));
