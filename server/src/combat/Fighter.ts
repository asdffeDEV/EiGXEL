import {
  BASIC_ATTACK, MANA_REGEN_PER_SECOND, REST, type Stats, TICK_RATE, addXp, attackIntervalMs, playerStats,
} from "@mmo/shared";

export interface FighterInit {
  id: string; accountId: string; x: number; y: number; level: number; xp: number; hp: number | null; mana: number | null;
}

/** ผู้เล่นหนึ่งคนในมุมมองของระบบต่อสู้ */
export class Fighter {
  readonly id: string;
  readonly accountId: string;
  x: number;
  y: number;
  level: number;
  xp: number;
  hp: number;
  mana: number;
  stats: Stats;
  angle = Math.PI / 2;
  attacking = false;
  online = true;
  dead = false;
  /** ตีโดนหรือโดนตีครั้งล่าสุด */
  lastCombatAt = 0;
  private nextAttackAt = 0;

  constructor({ id, accountId, x, y, level, xp, hp, mana }: FighterInit) {
    [this.id, this.accountId, this.x, this.y, this.level, this.xp] = [id, accountId, x, y, level, xp];
    this.stats = playerStats(level);
    this.hp = hp !== null && hp > 0 ? Math.min(hp, this.stats.hp) : this.stats.hp;
    this.mana = mana !== null ? Math.min(Math.max(mana, 0), this.stats.mana) : this.stats.mana;
  }

  /** ฟันได้ใน tick นี้หรือไม่ ถ้าได้จะเริ่มนับรอบถัดไป คืนตัวคูณดาเมจ */
  takeSwing(now: number): number | undefined {
    if (!this.attacking || this.dead || !this.online || now < this.nextAttackAt) return undefined;
    const { ms, bonus } = attackIntervalMs(BASIC_ATTACK.intervalMs, this.stats.attackSpeed);
    this.nextAttackAt = now + ms;
    return BASIC_ATTACK.multiplier * (1 + bonus);
  }

  /** คืน true เมื่อตายจากครั้งนี้ */
  hurt(amount: number, now: number): boolean {
    this.lastCombatAt = now;
    if (this.dead) return false;
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp > 0) return false;
    this.dead = true;
    this.attacking = false;
    return true;
  }

  /** คืน true เมื่ออัปเลเวล */
  gainXp(amount: number): boolean {
    const { level, xp, levelsGained } = addXp(this, amount);
    this.level = level;
    this.xp = xp;
    if (levelsGained === 0) return false;
    this.stats = playerStats(level);
    if (!this.dead) this.hp = this.stats.hp;
    this.mana = this.stats.mana;
    return true;
  }

  regenerate(now: number): void {
    if (this.dead) return;
    this.mana = Math.min(this.stats.mana, this.mana + MANA_REGEN_PER_SECOND / TICK_RATE);
    if (now - this.lastCombatAt > REST.afterMs) this.hp = Math.min(this.stats.hp, this.hp + (this.stats.hp * REST.hpPerSecond) / TICK_RATE);
  }
}
