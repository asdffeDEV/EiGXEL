import { CLEAVE } from "@mmo/shared";
import type * as Phaser from "phaser";
import { ART_SCALE, TEXT_DEPTH } from "./MapView.ts";

const LIFE_MS = 220;

/** รอยฟันกว้างและเงาตามหลังตอนพุ่ง */
export class Effects {
  constructor(private readonly scene: Phaser.Scene) {}

  cleave({ x, y }: { x: number; y: number }, angle: number): void {
    const shape = this.scene.add.graphics({ x, y: y - 6 }).setDepth(TEXT_DEPTH - 1);
    const [from, to] = [angle - CLEAVE.arc / 2, angle + CLEAVE.arc / 2];
    for (const [width, alpha] of [[10, 0.25], [5, 0.45], [1.5, 0.9]] as const) {
      shape.lineStyle(width, 0xf3e3bd, alpha).beginPath().arc(0, 0, CLEAVE.range - 5, from, to).strokePath();
    }
    this.fade(shape);
  }

  /** เงาตัวอัศวินหนึ่งภาพ */
  ghost({ x, y }: { x: number; y: number }, frame: number): void {
    this.fade(this.scene.add.image(x, y + 4, "body", frame).setOrigin(0.5, 61 / 64).setScale(ART_SCALE).setTint(0x9fc3e6).setAlpha(0.5).setDepth(y - 1));
  }

  private fade(target: Phaser.GameObjects.GameObject): void {
    this.scene.tweens.add({ targets: target, alpha: 0, duration: LIFE_MS, onComplete: () => target.destroy() });
  }
}
