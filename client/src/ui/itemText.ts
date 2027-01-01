import { type Item, JOB_INFO, type Job, type LootEvent, RARITIES, type Rarity, type Stats, canWear, itemName, sellPrice, upgradedStats } from "@mmo/shared";
import { formatNumber } from "./format.ts";

/** ข้อความของค่าพลัง ตามลำดับที่แสดง */
const percent = (value: number) => `${Math.round(value * 1000) / 10}%`;
/** ของตีบวกมีทศนิยม ต้องเห็นว่าเพิ่มจริงทุกขั้น */
const amount = (value: number) => (value < 1000 && !Number.isInteger(value) ? value.toFixed(1) : formatNumber(value));
const STATS: readonly [stat: keyof Stats, name: string, text: (value: number) => string][] = [
  ["atk", "พลังโจมตี", amount], ["hp", "HP", amount], ["def", "ป้องกัน", amount], ["mana", "มานา", formatNumber],
  ["critChance", "คริติคอล", percent], ["critDamage", "แรงคริติคอล", percent], ["dodge", "หลบหลีก", percent], ["lifesteal", "ดูดเลือด", percent],
  ["penetration", "เจาะเกราะ", percent], ["attackSpeed", "ความเร็วโจมตี", percent], ["haste", "เร่งสกิล", percent],
  ["hpRegen", "ฟื้นฟู", (value) => `${percent(value)}/วิ`],
];

export interface CompareRow { name: string; value: string; diff: number; change: string }

/** เทียบกับชิ้นที่ใส่อยู่ รวมค่าที่ชิ้นเก่ามีแต่ชิ้นใหม่ไม่มี */
export function compareRows(item: Pick<Item, "stats" | "plus">, worn: Pick<Item, "stats" | "plus"> | undefined): CompareRow[] {
  const [stats, old] = [upgradedStats(item), worn && upgradedStats(worn)];
  return STATS.flatMap(([stat, name, text]) => {
    const [value, before] = [stats[stat], old?.[stat]];
    if (value === undefined && before === undefined) return [];
    // ปัดเศษทศนิยมจากการลบ
    const diff = Number(((value ?? 0) - (before ?? 0)).toFixed(4));
    return [{ name, value: text(value ?? 0), diff, change: diff === 0 ? "" : `${diff > 0 ? "+" : "-"}${text(Math.abs(diff))}` }];
  });
}

export const statSummary = (item: Pick<Item, "stats">): string => compareRows(item, undefined).map(({ name, change }) => `${name} ${change}`).join("  ");

type Named = Pick<Item, "slot" | "job" | "level" | "rarity" | "stats" | "plus">;
export const itemTitle = (item: Named, job: Job = "sword"): string => `${itemName(item, job)}${item.plus ? ` +${item.plus}` : ""} Lv.${item.level} (${RARITIES[item.rarity].name})`;

/** ว่าง = ไม่ใช่อาวุธ จึงไม่ต้องบอก */
export const ownerText = ({ slot, job }: Pick<Item, "slot" | "job">): string => (job ? `สำหรับ${JOB_INFO[job].name}` : slot === "weapon" ? "ใช้ได้ทุกอาชีพ" : "");

export interface LootText { text: string; item?: Item; rarity?: Rarity }

/** ตัวเลขที่ลอยตรงจุดที่มอนสเตอร์ตาย */
export function gainText({ gold, xp = 0 }: LootEvent): { text: string; style: "xp" | "gold" }[] {
  return [
    ...(xp > 0 ? [{ text: `+${formatNumber(xp)} EXP`, style: "xp" as const }] : []),
    ...(gold > 0 ? [{ text: `+${formatNumber(gold)} ทอง`, style: "gold" as const }] : []),
  ];
}

/** ป้ายที่ควรขึ้นเมื่อได้ของ ทองจากมอนสเตอร์ลอยเป็นตัวเลขแทน เพราะถี่เกินไป */
export function lootText({ gold, item, sold }: LootEvent, job: Job = "sword"): LootText[] {
  const lines: LootText[] = [];
  if (gold < 0) lines.push({ text: `ล้มลง เสียทอง ${formatNumber(-gold)}` });
  if (item && item.id !== sold?.id) lines.push({ text: `ได้ ${itemTitle(item, job)}${canWear(item, job) ? "" : ` ${ownerText(item)}`}`, item, rarity: item.rarity });
  if (sold) lines.push({ text: `กระเป๋าเต็ม ขาย ${itemTitle(sold, job)} ได้ ${formatNumber(sellPrice(sold))} ทอง`, item: sold });
  return lines;
}
