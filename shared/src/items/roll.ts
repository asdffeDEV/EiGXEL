import { JOBS, type Job } from "../combat/jobs.ts";
import type { Stats } from "../combat/stats.ts";
import { DROP_CHANCE, ITEM_SLOTS, type Item, type ItemSlot, OWN_WEAPON_SHARE, RARITIES, RARITY_ORDER, type Rarity } from "./items.ts";

/** ค่าพิเศษ = สุ่ม from ถึง to คูณ step */
export const BONUSES: readonly { stat: keyof Stats; from: number; to: number; step: number }[] = [
  { stat: "critChance", from: 3, to: 6, step: 0.01 },
  { stat: "critDamage", from: 10, to: 20, step: 0.01 },
  { stat: "dodge", from: 1, to: 3, step: 0.01 },
  { stat: "lifesteal", from: 2, to: 5, step: 0.01 },
  { stat: "penetration", from: 4, to: 8, step: 0.01 },
  { stat: "attackSpeed", from: 4, to: 10, step: 0.01 },
  { stat: "haste", from: 4, to: 10, step: 0.01 },
  { stat: "hpRegen", from: 2, to: 5, step: 0.001 },
];
type Random = () => number;
const pick = <T>(list: readonly T[], random: Random): T => list[Math.floor(random() * list.length)]!;

function mainStats(slot: ItemSlot, level: number, trinket: "atk" | "hp", scale: () => number): Partial<Stats> {
  const value = (base: number) => Math.max(1, Math.round(base * scale()));
  if (slot === "weapon") return { atk: value(3 + level) };
  if (slot === "armor") return { hp: value(10 + 6 * level), def: value(2 + 0.8 * level) };
  return trinket === "hp" ? { hp: value(8 + 4 * level) } : { atk: value(1 + 0.5 * level) };
}

function rollRarity(random: Random): Rarity {
  let left = random();
  for (const rarity of RARITY_ORDER) if ((left -= RARITIES[rarity].chance) < 0) return rarity;
  return "common";
}

/** โอกาสคิดจากรายชื่ออาชีพ เพิ่มอาชีพใหม่แล้วแบ่งให้เอง */
export function rollJob<T extends string>(own: T, random: Random, jobs: readonly T[]): T {
  const others = jobs.filter((job) => job !== own);
  return others.length === 0 || random() < OWN_WEAPON_SHARE ? own : pick(others, random);
}

/** job = อาชีพของคนที่ได้ของ */
export function rollItem(level: number, job: Job, random: Random, newId: () => string): Item {
  const rarity = rollRarity(random);
  const slot = pick(ITEM_SLOTS, random);
  const { multiplier, bonuses } = RARITIES[rarity];
  const stats = mainStats(slot, level, random() < 0.5 ? "atk" : "hp", () => multiplier * (0.9 + random() * 0.2));
  const left = [...BONUSES];
  for (let i = 0; i < bonuses; i++) {
    const { stat, from, to, step } = left.splice(Math.floor(random() * left.length), 1)[0]!;
    // ปัดเศษจากการคูณทศนิยม เช่น 3 x 0.01
    stats[stat] = Number(((from + Math.floor(random() * (to - from + 1))) * step).toFixed(3));
  }
  return { id: newId(), slot, ...(slot === "weapon" && { job: rollJob(job, random, JOBS) }), level, rarity, stats, on: false };
}

/** undefined = ไม่ดรอป */
export const rollDrop = (monsterLevel: number, job: Job, random: Random, newId: () => string): Item | undefined =>
  random() < DROP_CHANCE ? rollItem(monsterLevel, job, random, newId) : undefined;

/** ของธรรมดาในร้าน ค่าไม่สุ่ม กันคนดวงไม่ดีไปต่อไม่ได้ */
export function shopStock(playerLevel: number, job: Job): Omit<Item, "id" | "on">[] {
  const level = [7, 4].find((tier) => playerLevel >= tier) ?? 1;
  return ITEM_SLOTS.map((slot) => ({ slot, ...(slot === "weapon" && { job }), level, rarity: "common", stats: mainStats(slot, level, "atk", () => 1) }));
}
