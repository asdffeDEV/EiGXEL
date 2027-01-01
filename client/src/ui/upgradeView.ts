import { type BagEvent, type Item, canFeed, isPrecious, needsMaterial, sellPrice, upgradeChance, upgradePrice } from "@mmo/shared";
import { compareRows } from "./itemText.ts";

export interface UpgradeView {
  to: number;
  chance: string;
  price: number;
  /** เฉพาะค่าที่เปลี่ยน */
  rows: { name: string; before: string; after: string }[];
  /** ของที่ใช้ตีได้ เรียงจากถูกไปแพง */
  materials: Item[];
  material: Item | undefined;
  /** เหตุผลที่ยังตีไม่ได้ */
  blocked: string | undefined;
}

export const chanceText = (chance: number): string => `${Math.round(chance * 1000) / 10}%`;

/** ไม่ได้เลือกของที่ใช้ จะหยิบชิ้นที่ถูกที่สุดให้ ยกเว้นของมีค่าที่ต้องเลือกเอง */
export function upgradeView({ gold, items }: BagEvent, id: string, materialId?: string): UpgradeView | undefined {
  const item = items.find((i) => i.id === id);
  if (!item) return undefined;
  const to = (item.plus ?? 0) + 1;
  const price = upgradePrice(item.level, to);
  const needed = needsMaterial(to);
  const materials = needed ? items.filter((i) => canFeed(item, i)).sort((a, b) => Number(isPrecious(a)) - Number(isPrecious(b)) || sellPrice(a) - sellPrice(b)) : [];
  const material = materials.find((i) => i.id === materialId) ?? materials.find((i) => !isPrecious(i));
  const now = compareRows(item, undefined);
  return {
    to, price, materials, material,
    chance: chanceText(upgradeChance(to, item.fails ?? 0)),
    rows: compareRows({ stats: item.stats, plus: to }, item).flatMap(({ name, value, diff }, i) => (diff === 0 ? [] : [{ name, before: now[i]!.value, after: value }])),
    blocked: gold < price ? "ทองไม่พอ" : !needed || material ? undefined : materials.length > 0 ? "เลือกของที่จะใช้ตี" : "ไม่มีของที่ใช้ตีได้",
  };
}
