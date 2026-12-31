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
}

export const BASE_STATS: Stats = {
  hp: 0, mana: 0, atk: 0, def: 0, critChance: 0, critDamage: 1.5, dodge: 0, lifesteal: 0, penetration: 0, attackSpeed: 0, haste: 0,
};

/** นักดาบ จนกว่าจะมีอาชีพอื่นในช่วงที่ 3 */
export function playerStats(level: number): Stats {
  return {
    ...BASE_STATS,
    hp: 100 + 20 * level, mana: 45 + 5 * level, atk: 10 + 2 * level, def: 6 + 2 * level, critChance: 0.05, dodge: 0.03,
  };
}

export const MANA_REGEN_PER_SECOND = 4;
/** ฟื้นเองหลังไม่ได้ตีและไม่โดนตี */
export const REST = { afterMs: 5000, hpPerSecond: 0.04 };
