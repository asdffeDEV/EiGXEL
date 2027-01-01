import { CLEAVE, type FxEvent, type Job, type Vec } from "@mmo/shared";
import type * as Phaser from "phaser";
import { JOB_ART, bodyOf } from "./jobArt.ts";
import { ART_SCALE, TEXT_DEPTH } from "./MapView.ts";
import { walkFrame } from "./walkCycle.ts";

const LIFE_MS = 220;

/** ภาพของสกิลทุกอาชีพ calm = ผู้เล่นขอลดการเคลื่อนไหว */
export class Effects {
  constructor(private readonly scene: Phaser.Scene, private readonly calm: boolean) {}

  cleave({ x, y }: { x: number; y: number }, angle: number): void {
    const shape = this.scene.add.graphics({ x, y: y - 6 }).setDepth(TEXT_DEPTH - 1);
    const [from, to] = [angle - CLEAVE.arc / 2, angle + CLEAVE.arc / 2];
    for (const [width, alpha] of [[10, 0.25], [5, 0.45], [1.5, 0.9]] as const) {
      shape.lineStyle(width, 0xf3e3bd, alpha).beginPath().arc(0, 0, CLEAVE.range - 5, from, to).strokePath();
    }
    this.fade(shape);
  }

  /** เงาตัวละครหนึ่งภาพ */
  ghost({ x, y }: Vec, job: Job, facing: string): void {
    const frame = walkFrame(facing, 8, true, 0, JOB_ART[job].columns);
    this.fade(this.scene.add.image(x, y + 4, bodyOf(job), frame).setOrigin(0.5, 61 / 64).setScale(ART_SCALE).setTint(job === "mage" ? 0xc9a8ff : 0x9fc3e6).setAlpha(0.5).setDepth(y - 1));
  }

  spark({ x, y }: Vec, color: number): void {
    this.fade(this.scene.add.circle(x, y, 3.5, color, 0.8).setDepth(TEXT_DEPTH - 1));
  }

  /** วงระเบิดของลูกไฟ */
  burst({ x, y }: Vec, radius: number): void {
    const shape = this.scene.add.graphics({ x, y }).setDepth(TEXT_DEPTH - 1);
    shape.fillStyle(0xff6a2a, 0.3).fillCircle(0, 0, radius).fillStyle(0xffb35c, 0.45).fillCircle(0, 0, radius * 0.6).fillStyle(0xfff0c8, 0.7).fillCircle(0, 0, radius * 0.28);
    shape.lineStyle(1.5, 0xffc27a, 0.9).strokeCircle(0, 0, radius);
    this.grow(shape, 320);
  }

  /** วงแสงตอนตื่นพลัง */
  awaken({ x, y }: Vec, color: number): void {
    const ring = this.scene.add.graphics({ x, y }).setDepth(TEXT_DEPTH - 1);
    ring.fillStyle(color, 0.3).fillCircle(0, 0, 60).lineStyle(3, color, 0.9).strokeCircle(0, 0, 60).lineStyle(1.5, 0xffffff, 0.8).strokeCircle(0, 0, 42);
    this.grow(ring, 900);
  }

  area({ kind, x, y, radius, ms }: Extract<FxEvent, { t: "area" }>): void {
    if (kind === "ice") {
      const ring = this.scene.add.graphics({ x, y }).setDepth(1);
      ring.fillStyle(0x9fdcff, 0.28).fillCircle(0, 0, radius).lineStyle(2, 0xd8f3ff, 0.9).strokeCircle(0, 0, radius);
      for (let i = 0; i < 8; i++) {
        const [cx, cy] = [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)];
        ring.lineStyle(1.5, 0xe9f9ff, 0.8).lineBetween(cx * radius * 0.35, cy * radius * 0.35, cx * radius * 0.85, cy * radius * 0.85);
      }
      return this.grow(ring, 700);
    }
    const mark = this.scene.add.graphics({ x, y }).setDepth(1);
    mark.fillStyle(0xe6c98a, 0.12).fillCircle(0, 0, radius).lineStyle(1.2, 0xf0d9a0, 0.7).strokeCircle(0, 0, radius);
    this.scene.time.delayedCall(ms, () => mark.destroy());
    if (this.calm) return;
    // ตำแหน่งลูกธนูเป็นภาพอย่างเดียว ดาเมจเซิร์ฟเวอร์คิดทั้งวง
    this.scene.time.addEvent({ delay: 45, repeat: Math.floor(ms / 45) - 4, callback: () => {
      const [turn, away] = [Math.random() * Math.PI * 2, Math.sqrt(Math.random()) * radius];
      const [tx, ty] = [x + Math.cos(turn) * away, y + Math.sin(turn) * away];
      const arrow = this.scene.add.rectangle(tx + 12, ty - 70, 1.4, 11, 0xf0dca8).setAngle(10).setDepth(TEXT_DEPTH - 1);
      this.scene.tweens.add({ targets: arrow, x: tx, y: ty - 4, duration: 150, onComplete: () => this.fade(arrow) });
    } });
  }

  private grow(shape: Phaser.GameObjects.Graphics, duration: number): void {
    if (!this.calm) shape.setScale(0.35);
    this.scene.tweens.add({ targets: shape, ...(this.calm ? {} : { scale: 1 }), alpha: 0, duration, ease: "Cubic.easeOut", onComplete: () => shape.destroy() });
  }

  private fade(target: Phaser.GameObjects.GameObject): void {
    this.scene.tweens.add({ targets: target, alpha: 0, duration: LIFE_MS, onComplete: () => target.destroy() });
  }
}
