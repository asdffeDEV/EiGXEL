import { BASIC_ATTACK, DASH } from "./skills.ts";
import { BASE_STATS, type Stats } from "./stats.ts";

export const JOBS = ["sword", "archer", "mage"] as const;
export type Job = (typeof JOBS)[number];

/** ค่าใน state และฐานข้อมูล ว่างหรือไม่รู้จักเล่นเป็นนักดาบ */
export const jobOf = (saved: string | null): Job => JOBS.find((job) => job === saved) ?? "sword";

/** bars เต็ม 5 ใช้ในหน้าเลือกอาชีพ */
export const JOB_INFO: Record<Job, { name: string; summary: string; bars: { tough: number; power: number; reach: number } }> = {
  sword: { name: "นักดาบ", summary: "อึด ระยะประชิด", bars: { tough: 5, power: 3, reach: 1 } },
  archer: { name: "นักธนู", summary: "เร็ว ระยะไกล หลบเก่ง", bars: { tough: 3, power: 3, reach: 5 } },
  mage: { name: "นักเวท", summary: "แรง แต่บอบบาง", bars: { tough: 2, power: 5, reach: 4 } },
};

export function playerStats(level: number, job: Job = "sword"): Stats {
  const base = { ...BASE_STATS, critChance: 0.05, dodge: 0.03, hpRegen: 0.005 };
  switch (job) {
    case "sword": return { ...base, hp: 100 + 20 * level, mana: 45 + 5 * level, atk: 10 + 2 * level, def: 6 + 2 * level };
    case "archer": return { ...base, hp: 80 + 15 * level, mana: 45 + 5 * level, atk: 9 + 1.8 * level, def: 3 + 1.2 * level, dodge: 0.08 };
    case "mage": return { ...base, hp: 70 + 12 * level, mana: 70 + 9 * level, atk: 11 + 2.3 * level, def: 2 + 0.8 * level, penetration: 0.1 };
  }
}

export interface Skill { id: string; name: string; level: number; mana: number; cooldownMs: number; hint: string; /** แต้มตื่นพลังเพิ่มดาเมจหรือลดคูลดาวน์ */ rank: "power" | "cooldown" }

/** ช่อง 1-3 ของแต่ละอาชีพ */
export const SKILLS: Record<Job, readonly [Skill, Skill, Skill]> = {
  sword: [
    { id: "cleave", name: "ฟันกว้าง", level: 1, mana: 10, cooldownMs: 4000, hint: "ฟันทุกตัวรอบด้านหน้า", rank: "power" },
    { id: "dash", name: "พุ่งชน", level: 3, mana: 15, cooldownMs: 7000, hint: "พุ่งไปข้างหน้า ชนทุกตัวบนทาง", rank: "cooldown" },
    { id: "guard", name: "ตั้งรับ", level: 6, mana: 20, cooldownMs: 12000, hint: "ลดดาเมจครึ่งหนึ่ง 4 วินาที", rank: "cooldown" },
  ],
  archer: [
    { id: "pierce", name: "ยิงทะลุ", level: 1, mana: 10, cooldownMs: 4000, hint: "ธนูทะลุทุกตัวในแนว", rank: "power" },
    { id: "hop", name: "กระโดดถอย", level: 3, mana: 15, cooldownMs: 6000, hint: "ถอยห่างจากศัตรูทันที", rank: "cooldown" },
    { id: "rain", name: "ฝนธนู", level: 6, mana: 25, cooldownMs: 12000, hint: "ธนูตกเป็นวง 5 ระลอก", rank: "power" },
  ],
  mage: [
    { id: "fireball", name: "ลูกไฟ", level: 1, mana: 14, cooldownMs: 4000, hint: "ระเบิดเป็นวงเมื่อโดน", rank: "power" },
    { id: "warp", name: "วาร์ป", level: 3, mana: 18, cooldownMs: 7000, hint: "ย้ายไปข้างหน้าทันที", rank: "cooldown" },
    { id: "ice", name: "วงน้ำแข็ง", level: 6, mana: 25, cooldownMs: 12000, hint: "ทุกตัวรอบตัวเดินช้าลงครึ่งหนึ่ง", rank: "power" },
  ],
};

/** สกิล 2 ก้าวละ step หน่วย เป็นจำนวน ticks ก้าว */
export const LEAP: Record<Job, { ticks: number; step: number }> = {
  sword: { ticks: DASH.ticks, step: DASH.step }, archer: { ticks: 4, step: 16 }, mage: { ticks: 1, step: 80 },
};

/** burst = รัศมีระเบิด pierce = ไม่หยุดเมื่อโดน */
export const SHOTS = {
  arrow: { speed: 320, range: 130, radius: 3, multiplier: 1 },
  pierce: { speed: 400, range: 200, radius: 4, multiplier: 1.8, pierce: true },
  bolt: { speed: 240, range: 120, radius: 4, multiplier: 1.2 },
  fireball: { speed: 200, range: 150, radius: 5, multiplier: 2, burst: 32 },
} satisfies Record<string, ShotDef>;
export interface ShotDef { speed: number; range: number; radius: number; multiplier: number; pierce?: true; burst?: number }
export type ShotKind = keyof typeof SHOTS;

/** โจมตีธรรมดา มี shot = ยิงออกไป และต้องหยุดเดินก่อน */
export const ATTACK: Record<Job, { intervalMs: number; range: number; multiplier: number; shot?: ShotKind }> = {
  sword: { intervalMs: BASIC_ATTACK.intervalMs, range: BASIC_ATTACK.range, multiplier: BASIC_ATTACK.multiplier },
  archer: { intervalMs: 600, range: SHOTS.arrow.range, multiplier: SHOTS.arrow.multiplier, shot: "arrow" },
  mage: { intervalMs: 800, range: SHOTS.bolt.range, multiplier: SHOTS.bolt.multiplier, shot: "bolt" },
};
/** ยืนนิ่งเท่านี้จึงยิงธรรมดาได้ */
export const STILL_MS = 150;

/** ลงที่มอนสเตอร์ใกล้สุดในพัด arc ด้านหน้าระยะ reach ไม่มีก็ลงห่างไป ahead */
export const RAIN = { radius: 40, ahead: 90, reach: 130, arc: (120 * Math.PI) / 180, waves: 5, everyMs: 400, multiplier: 0.6 };
/** slow คือความเร็วที่เหลือ */
export const ICE = { radius: 56, multiplier: 1.2, slow: 0.5, ms: 3000 };
