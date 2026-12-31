import { BASE_STATS, ITEM_SLOTS, type Item, RARITY_ORDER, type Stats } from "@mmo/shared";
import { z } from "zod";

const StatName = z.enum(Object.keys(BASE_STATS) as [keyof Stats, ...(keyof Stats)[]]);
/** strict: ของที่มีข้อมูลเกินจากที่รู้จักต้องเก็บไว้ทั้งก้อน ไม่ใช่ตัดส่วนเกินทิ้ง */
const SavedItem = z.strictObject({
  id: z.string(),
  slot: z.enum(ITEM_SLOTS),
  level: z.int().positive(),
  rarity: z.enum(RARITY_ORDER),
  stats: z.partialRecord(StatName, z.number()),
  on: z.boolean(),
});

/** ของจากรุ่นใหม่กว่าอาจอ่านไม่ออกหลัง Rollback เก็บไว้เซฟกลับที่เดิม */
export function parseItems(raw: unknown): { items: Item[]; unknownItems: unknown[] } {
  const items: Item[] = [];
  const unknownItems: unknown[] = [];
  for (const entry of Array.isArray(raw) ? raw : [raw]) {
    const parsed = SavedItem.safeParse(entry);
    if (parsed.success) items.push(parsed.data);
    else unknownItems.push(entry);
  }
  return { items, unknownItems };
}
