import { type Axis, type Job, LEAP, type Points, SKILLS, SKILL_BUFFER_MS, type SkillSlot, skillCooldownMs } from "@mmo/shared";

/** รอเซิร์ฟเวอร์ยืนยันการพุ่งนานสุดเท่านี้ */
const CONFIRM_MS = 1000;

const FACING: Record<string, number> = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };

/**
 * ทิศของสกิล: ทางที่กำลังฟัน ทางที่เดิน หรือทางหน้าตัวละคร ตามลำดับ
 * พุ่งชนให้ทางที่เดินมาก่อน เพราะตอนออโต้ตัวละครหันหามอนสเตอร์ตลอด จะพุ่งหนีไม่ได้
 */
export function skillAngle(slot: SkillSlot, { dx, dy }: { dx: Axis; dy: Axis }, swing: number | undefined, facing: string, job: Job = "sword"): number {
  const walk = dx !== 0 || dy !== 0 ? Math.atan2(dy, dx) : undefined;
  if (slot !== 2) return swing ?? walk ?? FACING[facing]!;
  // กระโดดถอยไปด้านหลัง นอกนั้นไปข้างหน้า
  return walk ?? (swing ?? FACING[facing]!) + (job === "archer" ? Math.PI : 0);
}

/** คูลดาวน์ที่ผู้เล่นเห็น และการพุ่งล่วงหน้า เซิร์ฟเวอร์ยังเป็นผู้ตัดสิน */
export class Skills {
  /** เร่งสกิลจากของที่ใส่ */
  haste = 0;
  points: Points = {};
  private job: Job = "sword";
  private readonly readyAt = [0, 0, 0];
  private wanted: { angle: number; until: number } | undefined;
  private dash = { left: 0, angle: 0 };

  /** เปลี่ยนอาชีพแล้วเซิร์ฟเวอร์ล้างคูลดาวน์ให้ */
  setJob(job: Job): void {
    if (job === this.job) return;
    this.job = job;
    this.clear();
  }

  /** ตื่นพลังแล้วเซิร์ฟเวอร์ล้างให้เช่นกัน แม้เป็นอาชีพเดิม */
  clear(): void {
    this.readyAt.fill(0);
    this.wanted = undefined;
    this.dash.left = 0;
  }

  /** เซิร์ฟเวอร์ใช้ท่านี้แล้ว */
  confirmed(slot: SkillSlot, now: number): void { this.readyAt[slot - 1] = now + skillCooldownMs(this.job, slot, this.haste, this.points); }

  remaining(slot: SkillSlot, now: number): number { return Math.max(0, this.readyAt[slot - 1]! - now); }

  pressDash(angle: number, now: number): void { this.wanted = { angle, until: now + SKILL_BUFFER_MS }; }

  /** มุมพุ่งของ tick นี้ เรียกหนึ่งครั้งต่อ tick */
  nextDash(me: { level: number; mana: number; dead: boolean }, now: number): number | undefined {
    if (me.dead) this.dash.left = 0;
    const { wanted } = this;
    const skill = SKILLS[this.job][1];
    if (this.dash.left === 0 && wanted) {
      if (now > wanted.until) this.wanted = undefined;
      else if (!me.dead && me.level >= skill.level && me.mana >= skill.mana && this.remaining(2, now) === 0) {
        this.dash = { left: LEAP[this.job].ticks, angle: wanted.angle };
        this.wanted = undefined;
        this.readyAt[1] = now + CONFIRM_MS;
      }
    }
    if (this.dash.left === 0) return undefined;
    this.dash.left--;
    return this.dash.angle;
  }
}
