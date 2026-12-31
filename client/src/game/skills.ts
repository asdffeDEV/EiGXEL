import { DASH, SKILLS, SKILL_BUFFER_MS, type SkillSlot } from "@mmo/shared";

/** รอเซิร์ฟเวอร์ยืนยันการพุ่งนานสุดเท่านี้ */
const CONFIRM_MS = 1000;

/** คูลดาวน์ที่ผู้เล่นเห็น และการพุ่งล่วงหน้า เซิร์ฟเวอร์ยังเป็นผู้ตัดสิน */
export class Skills {
  private readonly readyAt = [0, 0, 0];
  private wanted: { angle: number; until: number } | undefined;
  private dash = { left: 0, angle: 0 };

  /** เซิร์ฟเวอร์ใช้ท่านี้แล้ว */
  confirmed(slot: SkillSlot, now: number): void { this.readyAt[slot - 1] = now + SKILLS[slot - 1]!.cooldownMs; }

  remaining(slot: SkillSlot, now: number): number { return Math.max(0, this.readyAt[slot - 1]! - now); }

  pressDash(angle: number, now: number): void { this.wanted = { angle, until: now + SKILL_BUFFER_MS }; }

  /** มุมพุ่งของ tick นี้ เรียกหนึ่งครั้งต่อ tick */
  nextDash(me: { level: number; mana: number; dead: boolean }, now: number): number | undefined {
    if (me.dead) this.dash.left = 0;
    const { wanted } = this;
    const skill = SKILLS[1];
    if (this.dash.left === 0 && wanted) {
      if (now > wanted.until) this.wanted = undefined;
      else if (!me.dead && me.level >= skill.level && me.mana >= skill.mana && this.remaining(2, now) === 0) {
        this.dash = { left: DASH.ticks, angle: wanted.angle };
        this.wanted = undefined;
        this.readyAt[1] = now + CONFIRM_MS;
      }
    }
    if (this.dash.left === 0) return undefined;
    this.dash.left--;
    return this.dash.angle;
  }
}
