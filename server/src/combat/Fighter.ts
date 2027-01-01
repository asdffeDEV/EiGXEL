import {
  ATTACK, GUARD, MAX_LEVEL, type PointKey, type Points, awakenedStats, skillCooldownMs, spendPoint, type Job, LEAP, jobOf, type Grid, MANA_REGEN_PER_SECOND, type MoveInput, REST, SKILLS, SKILL_BUFFER_MS, STILL_MS, type SkillInput, type SkillSlot,
  type LootEvent, type Stats, TICK_RATE, type Vec, addXp, attackIntervalMs, facingOf, lifestealHeal,
  POTION, stepInput, withItems, WOUND,
} from "@mmo/shared";
import { Bag } from "../characters/Bag.ts";

export interface FighterInit {
  id: string; accountId: string; x: number; y: number; level: number; xp: number; hp: number | null; mana: number | null;
  /** null = ยังไม่เลือก เล่นเป็นนักดาบไปก่อน */
  job?: string | null;
  awakens?: number;
  points?: Points;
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
  /** ค่าที่เซฟ เก็บค่าที่รุ่นนี้ไม่รู้จักไว้ด้วย */
  savedJob: string | null;
  job: Job;
  awakens: number;
  /** ไม่แก้ในที่ ตัวเซฟจึงรู้จากการเปลี่ยนค่า */
  points: Points;
  angle = Math.PI / 2;
  attacking = false;
  online = true;
  dead = false;
  /** ตีโดนหรือโดนตีครั้งล่าสุด */
  lastCombatAt = 0;
  /** กำลังตั้งรับ ลดดาเมจที่ได้รับ */
  guarding = false;
  /** ติดแผลฉกรรจ์ การฟื้น HP ทุกทางลดลง */
  wounded = false;
  facing: string = "down";
  /** ท่าที่เริ่มใน tick นี้ */
  casts: { slot: SkillSlot; angle: number }[] = [];
  /** ของที่ได้ใน tick นี้ รอห้องส่งให้เจ้าของ */
  loot: LootEvent[] = [];
  /** จุดที่พุ่งผ่านใน tick นี้ */
  trail: Vec[] = [];
  /** มอนสเตอร์ที่การพุ่งครั้งนี้โดนแล้ว */
  readonly dashHit = new Set<string>();
  private nextAttackAt = 0;
  private readonly readyAt = [0, 0, 0];
  private wanted: (SkillInput & { until: number }) | undefined;
  private guardUntil = 0;
  private woundedUntil = 0;
  private potionReadyAt = 0;
  /** ยอดดูดเลือดในหนึ่งวินาทีล่าสุด */
  private drained: { at: number; amount: number }[] = [];
  /** ยอดฟื้นจากดูดเลือดและยาที่ยังไม่ได้บอกเจ้าของ */
  private healed = 0;
  private dash = { left: 0, angle: 0 };
  /** อาชีพยิงไกลต้องหยุดเดินก่อนจึงยิงธรรมดาได้ */
  private movedAt = -Infinity;

  constructor({ id, accountId, x, y, level, xp, hp, mana, job = null, awakens = 0, points = {} }: FighterInit, readonly bag: Bag = new Bag({ gold: 0, potions: 0, items: [] }, () => "")) {
    [this.id, this.accountId, this.x, this.y, this.level, this.xp] = [id, accountId, x, y, level, xp];
    this.savedJob = job;
    this.job = jobOf(job);
    this.awakens = awakens;
    this.points = points;
    this.stats = withItems(awakenedStats(level, this.job, this), bag.items);
    this.hp = hp !== null && hp > 0 ? Math.min(hp, this.stats.hp) : this.stats.hp;
    this.mana = mana !== null ? Math.min(Math.max(mana, 0), this.stats.mana) : this.stats.mana;
  }

  /** ก้าวหนึ่งก้าวตามที่ไคลเอนต์ขอ พุ่งไม่ได้ก็เดินธรรมดา */
  step(map: Grid, { dx, dy, dash }: Pick<MoveInput, "dx" | "dy" | "dash">, now: number): void {
    if (this.dead) return;
    if (dash === undefined) this.dash.left = 0;
    else if (this.dash.left === 0 && this.pay(2, now)) {
      this.dash = { left: LEAP[this.job].ticks, angle: dash };
      this.dashHit.clear();
      this.casts.push({ slot: 2, angle: dash });
    }
    const dashing = this.dash.left > 0;
    if (dashing || dx !== 0 || dy !== 0) this.movedAt = now;
    Object.assign(this, stepInput(map, this, dashing ? { dx, dy, dash: this.dash.angle } : { dx, dy }, this.job));
    if (dashing) {
      this.dash.left--;
      this.trail.push({ x: this.x, y: this.y });
      // กระโดดถอยยังหันหน้าหาศัตรู
      if (this.job !== "archer") this.facing = facingOf(Math.cos(this.dash.angle), Math.sin(this.dash.angle));
    } else if (dx !== 0) this.facing = dx > 0 ? "right" : "left";
    else if (dy !== 0) this.facing = dy > 0 ? "down" : "up";
  }

  /** กดก่อนพร้อมได้เล็กน้อย ใช้จริงใน update */
  castSkill(slot: SkillInput["slot"], angle: number, now: number): void {
    this.wanted = { slot, angle, until: now + SKILL_BUFFER_MS };
  }

  /** เรียกครั้งเดียวต่อ tick ก่อนคิดดาเมจ */
  update(now: number): void {
    if (this.dead) return;
    if (this.wanted && now > this.wanted.until) this.wanted = undefined;
    if (this.wanted && this.pay(this.wanted.slot, now)) {
      const { slot, angle } = this.wanted;
      this.wanted = undefined;
      this.casts.push({ slot, angle });
      if (slot === 3 && this.job === "sword") this.guardUntil = now + GUARD.ms;
    }
    this.guarding = now < this.guardUntil;
    this.wounded = now < this.woundedUntil;
    if (this.attacking) this.facing = facingOf(Math.cos(this.angle), Math.sin(this.angle));
    this.regenerate(now);
  }

  /** ตรวจเลเวล คูลดาวน์ และมานา ผ่านแล้วจึงหักทั้งหมดพร้อมกัน */
  private pay(slot: SkillSlot, now: number): boolean {
    const skill = SKILLS[this.job][slot - 1]!;
    if (!this.online || this.level < skill.level || this.mana < skill.mana || now < this.readyAt[slot - 1]!) return false;
    this.mana -= skill.mana;
    this.readyAt[slot - 1] = now + skillCooldownMs(this.job, slot, this.stats.haste, this.points);
    return true;
  }

  /** ฟันหรือยิงได้ใน tick นี้หรือไม่ ถ้าได้จะเริ่มนับรอบถัดไป คืนตัวคูณดาเมจ */
  takeSwing(now: number): number | undefined {
    if (!this.attacking || this.dead || !this.online || now < this.nextAttackAt) return undefined;
    if (ATTACK[this.job].shot && now - this.movedAt < STILL_MS) return undefined;
    const { ms, bonus } = attackIntervalMs(ATTACK[this.job].intervalMs, this.stats.attackSpeed);
    // รอบฟันไม่ลงตัวกับ tick จึงทดเศษไปรอบถัดไป ไม่งั้นความเร็วโจมตีที่เพิ่มทีละน้อยไม่มีผล
    const late = now - this.nextAttackAt;
    this.nextAttackAt = (late <= 2000 / TICK_RATE ? this.nextAttackAt : now) + ms;
    return ATTACK[this.job].multiplier * (1 + bonus);
  }

  /** คืน true เมื่อตายจากครั้งนี้ */
  hurt(amount: number, now: number): boolean {
    this.lastCombatAt = now;
    if (this.dead) return false;
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp > 0) return false;
    this.dead = true;
    this.attacking = this.guarding = this.wounded = false;
    return true;
  }

  /** คืน true เมื่ออัปเลเวล */
  gainXp(amount: number): boolean {
    const { level, xp, levelsGained } = addXp(this, amount);
    this.level = level;
    this.xp = xp;
    if (levelsGained === 0) return false;
    this.refreshStats();
    if (!this.dead) this.hp = this.stats.hp;
    this.mana = this.stats.mana;
    return true;
  }

  /** เริ่มใหม่ที่เลเวล 1 เปลี่ยนอาชีพแล้วแต้มคืนทั้งหมด คืน false เมื่อยังทำไม่ได้ */
  awaken(job: Job): boolean {
    if (this.dead || this.level < MAX_LEVEL) return false;
    const kept = job === this.savedJob ? this.points : {};
    [this.level, this.xp] = [1, 0];
    this.awakens++;
    this.setJob(job);
    this.points = kept;
    this.refreshStats();
    [this.hp, this.mana] = [this.stats.hp, this.stats.mana];
    return true;
  }

  spend(key: PointKey): boolean {
    const points = this.dead ? undefined : spendPoint(this, key);
    if (!points) return false;
    this.points = points;
    this.refreshStats();
    return true;
  }

  resetPoints(): void {
    if (Object.keys(this.points).length === 0) return;
    this.points = {};
    this.refreshStats();
  }

  /** null = กลับไปเลือกใหม่ เลือกแล้ว HP และมานาเต็ม แต้มคืนเพราะสกิลไม่เหมือนเดิม */
  setJob(job: Job | null): void {
    this.savedJob = job;
    this.job = jobOf(job);
    this.dash.left = 0;
    this.guardUntil = 0;
    this.wanted = undefined;
    this.readyAt.fill(0);
    this.bag.takeOffUnfit(this.job);
    this.points = {};
    this.refreshStats();
    if (job && !this.dead) [this.hp, this.mana] = [this.stats.hp, this.stats.mana];
  }

  /** เรียกหลังเปลี่ยนเลเวลหรือของที่ใส่ ไม่ฟื้นอะไรให้ */
  refreshStats(): void {
    this.stats = withItems(awakenedStats(this.level, this.job, this), this.bag.items);
    this.hp = Math.min(this.hp, this.stats.hp);
    this.mana = Math.min(this.mana, this.stats.mana);
  }

  wound(now: number): void {
    if (this.dead) return;
    this.woundedUntil = now + WOUND.ms;
    this.wounded = true;
  }

  /** ทางเดียวที่ HP ฟื้นระหว่างเล่น แผลฉกรรจ์จึงลดได้ครบทุกทาง */
  private heal(amount: number, now: number): number {
    if (this.dead) return 0;
    const before = this.hp;
    this.hp = Math.min(this.stats.hp, before + amount * (now < this.woundedUntil ? WOUND.healing : 1));
    return this.hp - before;
  }

  /** ยอดเต็มหน่วยที่ควรแสดง เศษเก็บไว้รวมครั้งหน้า */
  takeHealed(): number {
    const whole = Math.floor(this.healed + 1e-6); // เผื่อเศษจากการบวกทศนิยม
    this.healed = Math.max(0, this.healed - whole);
    return whole;
  }

  /** dealt คือ HP ที่มอนสเตอร์เสียจริง */
  drain(dealt: number, area: boolean, now: number): void {
    if (this.stats.lifesteal <= 0) return;
    this.drained = this.drained.filter(({ at }) => now - at < 1000);
    const healedThisSecond = this.drained.reduce((sum, { amount }) => sum + amount, 0);
    const amount = lifestealHeal(dealt, this.stats, { area, healedThisSecond });
    this.drained.push({ at: now, amount });
    this.healed += this.heal(amount, now);
  }

  drinkPotion(now: number): boolean {
    if (this.dead || !this.online || this.hp >= this.stats.hp || now < this.potionReadyAt || !this.bag.takePotion()) return false;
    this.potionReadyAt = now + POTION.cooldownMs;
    this.healed += this.heal(this.stats.hp * POTION.heal, now);
    return true;
  }

  private regenerate(now: number): void {
    this.mana = Math.min(this.stats.mana, this.mana + MANA_REGEN_PER_SECOND / TICK_RATE);
    const resting = now - this.lastCombatAt > REST.afterMs;
    this.heal((this.stats.hp * (this.stats.hpRegen + (resting ? REST.hpPerSecond : 0))) / TICK_RATE, now);
  }
}
