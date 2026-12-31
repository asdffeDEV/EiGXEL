export const MAX_LEVEL = 10;

const XP_TO_NEXT = [60, 350, 800, 3800, 5900, 8300, 11200, 14700, 17400];

/** EXP ที่ต้องใช้จากเลเวลนี้ไปเลเวลถัดไป เลเวลตันได้ 0 */
export const xpToNext = (level: number): number => XP_TO_NEXT[level - 1] ?? 0;
export const xpForKill = (monsterLevel: number): number => 6 + 4 * monsterLevel;

export function addXp({ level, xp }: { level: number; xp: number }, gained: number): { level: number; xp: number; levelsGained: number } {
  const before = level;
  xp += gained;
  while (level < MAX_LEVEL && xp >= xpToNext(level)) xp -= xpToNext(level++);
  return { level, xp: level === MAX_LEVEL ? 0 : xp, levelsGained: level - before };
}
