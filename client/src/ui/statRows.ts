import { JOB_INFO, MAX_LEVEL, type Stats, jobOf, xpToNext } from "@mmo/shared";
import type { PlayerView } from "../net/connection.ts";
import { formatNumber, starred } from "./format.ts";

const percent = (share: number) => `${Math.round(share * 1000) / 10}%`;
const of = (value: number, max: number) => `${formatNumber(value)} / ${formatNumber(max)}`;

export const statTitle = ({ name, job, level, awakens }: PlayerView): string => `${starred(name, awakens)}  ${JOB_INFO[jobOf(job)].name}  เลเวล ${level}`;

export function statRows({ level, awakens, xp, hp, maxHp, mana, maxMana }: PlayerView, stats: Stats): [name: string, value: string][] {
  const { atk, def, critChance, critDamage, dodge, lifesteal, penetration, attackSpeed, haste, hpRegen } = stats;
  return [
    ["EXP", level >= MAX_LEVEL ? "เลเวลสูงสุดแล้ว" : of(xp, xpToNext(level, awakens))],
    ["HP", of(hp, maxHp)],
    ["มานา", of(mana, maxMana)],
    ["พลังโจมตี", formatNumber(atk)],
    ["ป้องกัน", formatNumber(def)],
    ["คริติคอล", `${percent(critChance)} (แรง ${percent(critDamage)})`],
    ["หลบหลีก", percent(dodge)],
    ["ดูดเลือด", percent(lifesteal)],
    ["เจาะเกราะ", percent(penetration)],
    ["ความเร็วโจมตี", percent(attackSpeed)],
    ["เร่งสกิล", percent(haste)],
    ["ฟื้นฟู", `${Math.round(stats.hp * hpRegen * 10) / 10} /วินาที`],
  ];
}
