import { MAX_LEVEL, playerStats, xpToNext } from "@mmo/shared";
import type { PlayerView } from "../net/connection.ts";
import { formatNumber } from "./format.ts";

const percent = (share: number) => `${Math.round(share * 1000) / 10}%`;
const of = (value: number, max: number) => `${formatNumber(value)} / ${formatNumber(max)}`;

export function statRows({ level, xp, hp, maxHp, mana, maxMana }: PlayerView): [name: string, value: string][] {
  const { atk, def, critChance, critDamage, dodge, lifesteal, penetration } = playerStats(level);
  return [
    ["EXP", level >= MAX_LEVEL ? "เลเวลสูงสุดแล้ว" : of(xp, xpToNext(level))],
    ["HP", of(hp, maxHp)],
    ["มานา", of(mana, maxMana)],
    ["พลังโจมตี", formatNumber(atk)],
    ["ป้องกัน", formatNumber(def)],
    ["คริติคอล", `${percent(critChance)} (แรง ${percent(critDamage)})`],
    ["หลบหลีก", percent(dodge)],
    ["ดูดเลือด", percent(lifesteal)],
    ["เจาะเกราะ", percent(penetration)],
  ];
}
