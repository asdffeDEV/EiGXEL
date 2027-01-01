import type { Stats } from "../combat/stats.ts";
import type { Item } from "./items.ts";

/** โอกาสตี +1 ถึง +8 ขั้นที่สูงกว่านี้ใช้ LAST_CHANCE ไม่มีขั้นสูงสุด */
const CHANCES = [1, 1, 1, 0.7, 0.5, 0.3, 0.1, 0.05];
const LAST_CHANCE = 0.01;
/** โอกาสที่เพิ่มต่อครั้งที่พลาด จนกว่าจะติด */
export const UPGRADE_PITY = 0.01;
/** ต่อขั้น คิดจากค่าเดิมของชิ้นนั้น */
export const UPGRADE_BONUS = 0.1;
const PRICE = 20;
const FREE_STEPS = 3;
/** ของที่ใช้ตีเลเวลต่ำกว่าได้ไม่เกินนี้ กันการซื้อของเลเวล 1 มาตีของเลเวลสูง */
const MATERIAL_LEVEL_GAP = 2;
/** ตีติดตั้งแต่ขั้นนี้ประกาศให้ทุกคนเห็น */
export const ANNOUNCE_PLUS = 7;

export const upgradeChance = (to: number, fails: number): number => Math.min(1, (CHANCES[to - 1] ?? LAST_CHANCE) + fails * UPGRADE_PITY);
export const upgradePrice = (level: number, to: number): number => PRICE * level * to;
export const needsMaterial = (to: number): boolean => to > FREE_STEPS;
export const canFeed = (target: Item, material: Item): boolean =>
  !material.on && material.id !== target.id && material.slot === target.slot && material.level >= target.level - MATERIAL_LEVEL_GAP;

/** ค่าของชิ้นนี้รวมขั้นบวก ค่าพิเศษไม่เพิ่ม HP เป็นจำนวนเต็มเพราะส่งในเครือข่ายเป็นจำนวนเต็ม */
export function upgradedStats({ stats, plus = 0 }: Pick<Item, "stats" | "plus">): Partial<Stats> {
  if (plus === 0) return stats;
  const total = { ...stats };
  for (const [stat, unit] of [["atk", 10], ["def", 10], ["hp", 1]] as const) {
    const value = stats[stat];
    if (value !== undefined) total[stat] = Math.round(value * (1 + plus * UPGRADE_BONUS) * unit) / unit;
  }
  return total;
}

/** ต้องถามยืนยันก่อนขายหรือใช้ตี */
export const isPrecious = ({ rarity, plus = 0 }: Pick<Item, "rarity" | "plus">): boolean => rarity === "rare" || rarity === "legendary" || plus > 0;
/** ขายรวมในปุ่มเดียวได้ */
export const isJunk = ({ on, rarity, plus = 0 }: Pick<Item, "on" | "rarity" | "plus">): boolean => !on && rarity === "common" && plus === 0;
