import { cooldownMs } from "./damage.ts";
import { type Job, SKILLS, playerStats } from "./jobs.ts";
import type { Stats } from "./stats.ts";
import type { SkillSlot } from "../protocol.ts";

/** ได้ต่อการตื่นพลังหนึ่งครั้ง เป็นสัดส่วนของค่าพื้นฐาน */
export const AWAKEN_BONUS = 0.05;
/** แต้มละเท่านี้ */
export const SKILL_POWER_STEP = 0.1;
export const SKILL_COOLDOWN_STEP = 0.06;

/** atk และ hp เป็นสัดส่วนของค่าพื้นฐาน ที่เหลือบวกตรงๆ แต้มสกิลมีผลตาม rank ของสกิล */
const STAT_POINTS = {
  atk: { step: 0.02, max: Infinity }, hp: { step: 0.02, max: Infinity },
  critChance: { step: 0.02, max: Infinity }, critDamage: { step: 0.02, max: Infinity },
  // เต็มแล้วยังไม่เกินเพดานหลบหลีก 40% ของทุกอาชีพ
  dodge: { step: 0.02, max: 16 },
  lifesteal: { step: 0.02, max: Infinity }, penetration: { step: 0.02, max: Infinity },
  attackSpeed: { step: 0.02, max: Infinity }, haste: { step: 0.02, max: Infinity }, hpRegen: { step: 0.002, max: Infinity },
} satisfies Partial<Record<keyof Stats, { step: number; max: number }>>;
const SKILL_POINT = { step: 0, max: 5 };

export type StatPoint = keyof typeof STAT_POINTS;
export type PointKey = `skill${SkillSlot}` | StatPoint;
export const POINTS: Record<PointKey, { step: number; max: number }> = { skill1: SKILL_POINT, skill2: SKILL_POINT, skill3: SKILL_POINT, ...STAT_POINTS };
export const isPointKey = (key: unknown): key is PointKey => typeof key === "string" && Object.hasOwn(POINTS, key);

/** จำนวนแต้มในแต่ละช่อง อาจมีช่องที่รุ่นนี้ไม่รู้จัก ห้ามแก้ในที่ */
export type Points = Readonly<Record<string, number>>;
export interface Awakening { awakens: number; points: Points }
export const NOT_AWAKENED: Awakening = { awakens: 0, points: {} };

export const pointsLeft = ({ awakens, points }: Awakening): number => awakens - Object.values(points).reduce((sum, n) => sum + n, 0);

/** undefined = ใส่ไม่ได้ */
export function spendPoint(awakening: Awakening, key: PointKey): Points | undefined {
  const used = awakening.points[key] ?? 0;
  return pointsLeft(awakening) > 0 && used < POINTS[key].max ? { ...awakening.points, [key]: used + 1 } : undefined;
}

/** ค่าของตัวละครก่อนรวมของที่ใส่ */
export function awakenedStats(level: number, job: Job, { awakens, points }: Awakening = NOT_AWAKENED): Stats {
  const stats = playerStats(level, job);
  for (const key of Object.keys(STAT_POINTS) as StatPoint[]) {
    const extra = (points[key] ?? 0) * STAT_POINTS[key].step;
    if (key === "atk" || key === "hp") stats[key] *= 1 + awakens * AWAKEN_BONUS + extra;
    else stats[key] += extra;
  }
  // ส่งผ่านเครือข่ายเป็นจำนวนเต็ม
  stats.hp = Math.round(stats.hp);
  return stats;
}

const rankOf = (job: Job, slot: SkillSlot, rank: "power" | "cooldown", points: Points): number => (SKILLS[job][slot - 1]!.rank === rank ? points[`skill${slot}`] ?? 0 : 0);

/** ตัวคูณดาเมจของสกิลจากแต้ม */
export const skillPower = (job: Job, slot: SkillSlot, points: Points): number => 1 + rankOf(job, slot, "power", points) * SKILL_POWER_STEP;
export const skillCooldownMs = (job: Job, slot: SkillSlot, haste: number, points: Points): number =>
  cooldownMs(SKILLS[job][slot - 1]!.cooldownMs * (1 - rankOf(job, slot, "cooldown", points) * SKILL_COOLDOWN_STEP), haste);
