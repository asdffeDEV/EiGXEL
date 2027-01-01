import { expect, it } from "vitest";
import { MAX_LEVEL, SKILLS, addXp, xpForKill, xpToNext } from "../src/index.ts";

it("EXP ครบพอดีแล้วขึ้นเลเวล ยังไม่ครบเก็บไว้", () => {
  expect(addXp({ level: 1, xp: 50 }, 9)).toEqual({ level: 1, xp: 59, levelsGained: 0 });
  expect(addXp({ level: 1, xp: 50 }, 10)).toEqual({ level: 2, xp: 0, levelsGained: 1 });
});

it("EXP ก้อนใหญ่อัปหลายเลเวลและเก็บเศษ เลเวล 10 แล้ว EXP เป็น 0", () => {
  expect(addXp({ level: 1, xp: 0 }, xpToNext(1) + xpToNext(2) + 5)).toEqual({ level: 3, xp: 5, levelsGained: 2 });
  expect(addXp({ level: 9, xp: 0 }, 1_000_000)).toEqual({ level: MAX_LEVEL, xp: 0, levelsGained: 1 });
  expect(addXp({ level: MAX_LEVEL, xp: 0 }, 100)).toEqual({ level: MAX_LEVEL, xp: 0, levelsGained: 0 });
});

it("EXP รวมถึงเลเวล 10 เท่ากับ 62,510 และที่ 20 ตัวต่อนาทีใช้ 1.5-3 ชั่วโมง", () => {
  const levels = Array.from({ length: MAX_LEVEL - 1 }, (_, i) => i + 1);
  expect(levels.reduce((sum, level) => sum + xpToNext(level), 0)).toBe(62_510);
  const minutes = levels.map((level) => Math.ceil(xpToNext(level) / xpForKill(Math.min(level, 8))) / 20);
  expect(minutes[0]).toBeLessThanOrEqual(2);
  const total = minutes.reduce((a, b) => a + b, 0);
  expect(total).toBeGreaterThan(90);
  expect(total).toBeLessThan(180);
  // แต่ละเลเวลนานขึ้นเสมอ ไม่มีเลเวลที่กระโดดจนรู้สึกตัน
  minutes.reduce((a, b) => { expect(b).toBeGreaterThan(a); return b; });
});

it("สกิลปลดล็อกที่เลเวล 1, 3, 6", () => {
  for (const skills of Object.values(SKILLS)) expect(skills.map((s) => s.level)).toEqual([1, 3, 6]);
});
