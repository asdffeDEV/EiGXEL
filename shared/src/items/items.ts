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
