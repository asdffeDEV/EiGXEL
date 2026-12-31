const COLUMNS = 9;
const ROWS = ["up", "left", "down", "right"];
const STEPS = 8;
/** ระยะต่อหนึ่งภาพ ครบรอบก้าวทุก 32 หน่วย (2 ช่อง) */
const STEP_DISTANCE = 4;
const BREATH_MS = 700;

/** เลขช่องในแผ่นอัศวิน: แถว 0-3 เดิน, แถว 4-7 ยืน */
export function walkFrame(facing: string, distance: number, walking: boolean, now: number): number {
  const row = Math.max(0, ROWS.includes(facing) ? ROWS.indexOf(facing) : 2);
  if (!walking) return (row + 4) * COLUMNS + (Math.floor(now / BREATH_MS) % 2);
  return row * COLUMNS + 1 + (Math.floor(distance / STEP_DISTANCE) % STEPS);
}
