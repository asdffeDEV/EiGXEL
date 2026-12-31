import type { Stats } from "./stats.ts";

export type Hit = { kind: "hit" | "crit" | "dodge"; amount: number };

const DODGE_CAP = 0.4;
const LIFESTEAL_CAP_PER_SECOND = 0.25;
const MIN_ATTACK_MS = 100;
const MIN_COOLDOWN_MS = 200;

/** ลำดับ: หลบหลีก → ตัวคูณสกิล → คริติคอล → เกราะ → ลดดาเมจจากสกิล */
export function rollHit(attacker: Stats, defender: Stats, { multiplier, reduction = 0, undodgeable = false, random }: {
  multiplier: number; reduction?: number; undodgeable?: boolean; random: () => number;
}): Hit {
  if (!undodgeable && random() < Math.min(defender.dodge, DODGE_CAP)) return { kind: "dodge", amount: 0 };
  let damage = attacker.atk * multiplier;
  const crit = random() < attacker.critChance;
  if (crit) damage *= attacker.critDamage + Math.max(0, attacker.critChance - 1);
  damage *= 100 / (100 + defender.def * (1 - Math.min(attacker.penetration, 1)));
  damage *= 1 + Math.max(0, attacker.penetration - 1) * 0.5;
  damage *= 1 - reduction;
  return { kind: crit ? "crit" : "hit", amount: Math.max(1, Math.round(damage)) };
}

/** dealt คือ HP ที่เป้าหมายเสียจริง ไม่นับดาเมจส่วนเกิน */
export function lifestealHeal(dealt: number, attacker: Stats, { area, healedThisSecond }: { area: boolean; healedThisSecond: number }): number {
  const room = Math.max(0, attacker.hp * LIFESTEAL_CAP_PER_SECOND - healedThisSecond);
  return Math.min(dealt * attacker.lifesteal * (area ? 0.5 : 1), room);
}

/** bonus คือดาเมจที่เพิ่มจากความเร็วส่วนที่เกิน 10 ครั้งต่อวินาที */
export function attackIntervalMs(baseMs: number, attackSpeed: number): { ms: number; bonus: number } {
  const ms = baseMs / (1 + attackSpeed);
  return ms >= MIN_ATTACK_MS ? { ms, bonus: 0 } : { ms: MIN_ATTACK_MS, bonus: MIN_ATTACK_MS / ms - 1 };
}

export const cooldownMs = (baseMs: number, haste: number): number => Math.max(MIN_COOLDOWN_MS, baseMs / (1 + haste));
