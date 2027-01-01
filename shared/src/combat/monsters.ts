import { BASE_STATS, type Stats } from "./stats.ts";

export interface MonsterDef {
  name: string;
  levels: [from: number, to: number];
  /** หน่วยต่อวินาที */
  speed: number;
  /** เห็นผู้เล่นในระยะนี้แล้วไล่ 0 = สู้เมื่อโดนตีเท่านั้น */
  aggro: number;
  /** ระยะตี นับจากกึ่งกลางถึงกึ่งกลาง */
  reach: number;
  radius: number;
  windupMs: number;
  restMs: number;
  /** ตีโดนแล้วติดแผลฉกรรจ์ */
  wounds?: true;
  /** โดนตีแล้วพวกเดียวกันในระยะนี้เข้ามาช่วย */
  pack?: number;
  stats: (level: number) => Partial<Stats>;
}

export const MONSTERS = {
  slime: {
    name: "สไลม์", levels: [1, 3], speed: 35, aggro: 0, reach: 18, radius: 7, windupMs: 500, restMs: 1500,
    stats: (l) => ({ hp: 26 + 11 * l, atk: 5.2 + 2 * l }),
  },
  wolf: {
    name: "หมาป่า", levels: [3, 6], speed: 70, aggro: 80, reach: 22, radius: 9, windupMs: 400, restMs: 1000, pack: 90,
    stats: (l) => ({ hp: 36 + 14 * l, atk: 8.5 + 3.4 * l, def: 2, dodge: 0.15 }),
  },
  goblin: {
    name: "ก็อบลิน", levels: [6, 8], speed: 60, aggro: 90, reach: 22, radius: 8, windupMs: 450, restMs: 1100, wounds: true, pack: 90,
    stats: (l) => ({ hp: 54 + 17 * l, atk: 10.2 + 4.1 * l, def: 10, dodge: 0.03 }),
  },
} satisfies Record<string, MonsterDef>;
export type MonsterKind = keyof typeof MONSTERS;

export const monsterStats = (kind: MonsterKind, level: number): Stats => ({ ...BASE_STATS, ...MONSTERS[kind].stats(level) });

export const RESPAWN_MS = 10_000;
/** ไล่ไกลจากจุดเกิดได้ไม่เกินนี้ */
export const LEASH = 200;
/** ทำดาเมจอย่างน้อยเท่านี้ของ HP สูงสุดจึงได้ EXP */
export const REWARD_SHARE = 0.1;
