import type { Stats } from "../combat/stats.ts";

export const ITEM_SLOTS = ["weapon", "armor", "trinket"] as const;
export type ItemSlot = (typeof ITEM_SLOTS)[number];
export const RARITY_ORDER = ["common", "good", "rare", "legendary"] as const;
export type Rarity = (typeof RARITY_ORDER)[number];

export interface Item {
  id: string;
  slot: ItemSlot;
  level: number;
  rarity: Rarity;
  stats: Partial<Stats>;
  /** ใส่อยู่ แต่ละช่องใส่ได้หนึ่งชิ้น */
  on: boolean;
}

type Look = Pick<Item, "slot" | "level" | "rarity" | "stats">;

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
/** heal เป็นสัดส่วนของ HP สูงสุด */
export const POTION = { price: 30, heal: 0.4, cooldownMs: 15_000 };
export const DEATH_GOLD_LOSS = 0.05;

export const goldForKill = (monsterLevel: number): number => monsterLevel;
export const buyPrice = (level: number): number => 100 * level;
export const sellPrice = ({ level, rarity }: Pick<Item, "level" | "rarity">): number => RARITIES[rarity].sell * level;

/** บวกค่าของชิ้นที่ใส่อยู่ */
export function withItems(base: Stats, items: readonly Item[]): Stats {
  const total = { ...base };
  for (const { on, stats } of items) {
    if (on) for (const [stat, value] of Object.entries(stats) as [keyof Stats, number][]) total[stat] += value;
  }
  return total;
}

const LOOKS: Record<"weapon" | "armor", [name: string, icon: string][]> = {
  weapon: [["มีดสั้น", "dagger"], ["ดาบโค้ง", "falchion"], ["ดาบยาว", "longsword"], ["ดาบใหญ่", "greatsword"]],
  armor: [["เกราะหนัง", "leather"], ["เกราะห่วง", "ring-mail"], ["เกราะเกล็ด", "scale-mail"], ["เกราะเหล็ก", "plate"]],
};
const LEGENDS: Record<ItemSlot, [name: string, icon: string]> = {
  weapon: ["ดาบเสี้ยวด้ามทอง", "legend-weapon"], armor: ["เกราะมังกรทอง", "legend-armor"], trinket: ["สร้อยหน้าทอง", "legend-trinket"],
};

function look({ slot, level, rarity, stats }: Look): [name: string, icon: string] {
  if (rarity === "legendary") return LEGENDS[slot];
  if (slot === "trinket") return stats.hp === undefined ? ["แหวนทับทิม", "ruby-ring"] : ["สร้อยฟ้า", "blue-amulet"];
  return LOOKS[slot][Math.min(3, Math.floor((level - 1) / 2))]!;
}
export const itemName = (item: Look): string => look(item)[0];
/** ชื่อไฟล์ใน art/items ไม่มีนามสกุล */
export const itemIcon = (item: Look): string => look(item)[1];
