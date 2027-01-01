import type { Job } from "../combat/jobs.ts";
import type { Stats } from "../combat/stats.ts";
import { upgradedStats } from "./upgrade.ts";

export const ITEM_SLOTS = ["weapon", "armor", "trinket"] as const;
export type ItemSlot = (typeof ITEM_SLOTS)[number];
export const RARITY_ORDER = ["common", "good", "rare", "legendary"] as const;
export type Rarity = (typeof RARITY_ORDER)[number];

export interface Item {
  id: string;
  slot: ItemSlot;
  /** อาวุธของอาชีพเดียว ไม่มี = ใช้ได้ทุกอาชีพ รวมถึงอาวุธที่ดรอปก่อนมีระบบนี้ */
  job?: Job;
  level: number;
  rarity: Rarity;
  /** ค่าตอนได้มา ยังไม่รวมขั้นบวก */
  stats: Partial<Stats>;
  /** ขั้นบวก ไม่มี = 0 */
  plus?: number;
  /** ครั้งที่พลาดติดกันในขั้นถัดไป ไม่มี = 0 */
  fails?: number;
  /** ใส่อยู่ แต่ละช่องใส่ได้หนึ่งชิ้น */
  on: boolean;
}

type Look = Pick<Item, "slot" | "job" | "level" | "rarity" | "stats">;

/** sell คูณกับเลเวลของของ */
export const RARITIES: Record<Rarity, { name: string; chance: number; multiplier: number; bonuses: number; sell: number }> = {
  common: { name: "ธรรมดา", chance: 0.7, multiplier: 1, bonuses: 0, sell: 8 },
  good: { name: "ดี", chance: 0.22, multiplier: 1.1, bonuses: 1, sell: 20 },
  rare: { name: "หายาก", chance: 0.07, multiplier: 1.25, bonuses: 2, sell: 60 },
  legendary: { name: "ตำนาน", chance: 0.01, multiplier: 1.5, bonuses: 3, sell: 200 },
};

export const BAG_SIZE = 24;
export const MAX_POTIONS = 20;
export const DROP_CHANCE = 0.12;
/** อาวุธที่ดรอปเป็นของอาชีพคนได้ ที่เหลือแบ่งอาชีพอื่นเท่ากัน */
export const OWN_WEAPON_SHARE = 0.5;
/** heal เป็นสัดส่วนของ HP สูงสุด */
export const POTION = { price: 30, heal: 0.4, cooldownMs: 15_000 };
export const DEATH_GOLD_LOSS = 0.05;

export const goldForKill = (monsterLevel: number): number => monsterLevel;
export const buyPrice = (level: number): number => 100 * level;
export const sellPrice = ({ level, rarity }: Pick<Item, "level" | "rarity">): number => RARITIES[rarity].sell * level;

export const canWear = ({ job }: Pick<Item, "job">, wearer: Job): boolean => job === undefined || job === wearer;

/** บวกค่าของชิ้นที่ใส่อยู่ */
export function withItems(base: Stats, items: readonly Item[]): Stats {
  const total = { ...base };
  for (const item of items) {
    if (item.on) for (const [stat, value] of Object.entries(upgradedStats(item)) as [keyof Stats, number][]) total[stat] += value;
  }
  return total;
}

/** ค่าพลังเท่ากันทุกอาชีพ */
const WEAPONS: Record<Job, [name: string, icon: string][]> = {
  sword: [["มีดสั้น", "dagger"], ["ดาบโค้ง", "falchion"], ["ดาบยาว", "longsword"], ["ดาบใหญ่", "greatsword"]],
  archer: [["ธนูสั้น", "shortbow"], ["ธนูศึก", "war-bow"], ["ธนูยาว", "longbow"], ["ธนูใหญ่", "great-bow"]],
  mage: [["ไม้เท้าตะขอ", "hook-staff"], ["ไม้เท้าเพลิง", "ember-staff"], ["ไม้เท้ากระดูก", "bone-staff"], ["ไม้เท้าตะวัน", "sun-staff"]],
};
const ARMORS: [name: string, icon: string][] = [["เกราะหนัง", "leather"], ["เกราะห่วง", "ring-mail"], ["เกราะเกล็ด", "scale-mail"], ["เกราะเหล็ก", "plate"]];
const LEGEND_WEAPONS: Record<Job, [name: string, icon: string]> = {
  sword: ["ดาบเสี้ยวด้ามทอง", "legend-weapon"], archer: ["ธนูสายฟ้า", "legend-bow"], mage: ["ไม้เท้าพงไพร", "legend-staff"],
};
const LEGENDS: Record<"armor" | "trinket", [name: string, icon: string]> = {
  armor: ["เกราะมังกรทอง", "legend-armor"], trinket: ["สร้อยหน้าทอง", "legend-trinket"],
};

/** อาวุธที่ไม่มีอาชีพ ชื่อและภาพตามคนถือ */
function look({ slot, level, rarity, stats, job: own }: Look, holder: Job): [name: string, icon: string] {
  const job = own ?? holder;
  if (rarity === "legendary") return slot === "weapon" ? LEGEND_WEAPONS[job] : LEGENDS[slot];
  if (slot === "trinket") return stats.hp === undefined ? ["แหวนทับทิม", "ruby-ring"] : ["สร้อยฟ้า", "blue-amulet"];
  return (slot === "weapon" ? WEAPONS[job] : ARMORS)[Math.min(3, Math.floor((level - 1) / 2))]!;
}
export const itemName = (item: Look, holder: Job = "sword"): string => look(item, holder)[0];
/** ชื่อไฟล์ใน art/items ไม่มีนามสกุล */
export const itemIcon = (item: Look, holder: Job = "sword"): string => look(item, holder)[1];
