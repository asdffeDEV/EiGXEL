/** สัดส่วนเก็บเป็นทศนิยม 1 = 100% */
export interface Stats {
  hp: number;
  mana: number;
  atk: number;
  def: number;
  critChance: number;
  critDamage: number;
  dodge: number;
  lifesteal: number;
  penetration: number;
  attackSpeed: number;
  haste: number;
  /** สัดส่วนของ HP สูงสุดที่ฟื้นต่อวินาที ทำงานแม้กำลังสู้ */
  hpRegen: number;
}

export const BASE_STATS: Stats = {
  hp: 0, mana: 0, atk: 0, def: 0, critChance: 0, critDamage: 1.5, dodge: 0, lifesteal: 0, penetration: 0, attackSpeed: 0, haste: 0, hpRegen: 0,
};

/** นักดาบ จนกว่าจะมีอาชีพอื่นในช่วงที่ 3 */
export function playerStats(level: number): Stats {
  return {
    ...BASE_STATS,
    hp: 100 + 20 * level, mana: 45 + 5 * level, atk: 10 + 2 * level, def: 6 + 2 * level, critChance: 0.05, dodge: 0.03, hpRegen: 0.005,
  };
}

export const MANA_REGEN_PER_SECOND = 4;
/** ฟื้นเพิ่มหลังไม่ได้ตีและไม่โดนตี */
export const REST = { afterMs: 5000, hpPerSecond: 0.04 };
/** แผลฉกรรจ์: การฟื้น HP ทุกทางเหลือ healing เท่า นาน ms นับใหม่เมื่อโดนซ้ำ ไม่ซ้อนกัน */
export const WOUND = { ms: 3000, healing: 0.6 };
