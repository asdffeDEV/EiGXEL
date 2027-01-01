import { type Awakening, type Job, POINTS, type PointKey, SKILLS, SKILL_COOLDOWN_STEP, SKILL_POWER_STEP, type StatPoint, spendPoint } from "@mmo/shared";

const STAT_NAMES: Record<StatPoint, string> = {
  atk: "พลังโจมตี", hp: "HP", critChance: "คริติคอล", critDamage: "แรงคริติคอล", dodge: "หลบหลีก", lifesteal: "ดูดเลือด",
  penetration: "เจาะเกราะ", attackSpeed: "ความเร็วโจมตี", haste: "เร่งสกิล", hpRegen: "ฟื้นฟูต่อวินาที",
};
const percent = (share: number) => `${Math.round(share * 1000) / 10}%`;

/** effect คือผลสะสมตอนนี้ ว่างเมื่อยังไม่ใส่ */
export interface PointRow { key: PointKey; name: string; effect: string; step: string; used: string; can: boolean }

export function pointRows(job: Job, awakening: Awakening): PointRow[] {
  return (Object.keys(POINTS) as PointKey[]).map((key) => {
    const used = awakening.points[key] ?? 0;
    const { step, max } = POINTS[key];
    const skill = key.startsWith("skill") ? SKILLS[job][Number(key.slice(5)) - 1] : undefined;
    const effect = (n: number) => (!skill ? `+${percent(n * step)}` : skill.rank === "power" ? `ดาเมจ +${percent(n * SKILL_POWER_STEP)}` : `คูลดาวน์ -${percent(n * SKILL_COOLDOWN_STEP)}`);
    return {
      key, name: skill?.name ?? STAT_NAMES[key as StatPoint], effect: used ? effect(used) : "", step: `แต้มละ ${effect(1)}`,
      used: max === Infinity ? String(used) : `${used}/${max}`, can: spendPoint(awakening, key) !== undefined,
    };
  });
}
