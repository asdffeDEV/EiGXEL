import type * as Phaser from "phaser";
import { TEXT_DEPTH } from "./MapView.ts";

const WIDTH = 20, HEIGHT = 2.5;

/** แถบ HP เหนือหัว */
export class HealthBar {
  private readonly back: Phaser.GameObjects.Rectangle;
  private readonly fill: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene, color: number) {
    this.back = scene.add.rectangle(0, 0, WIDTH + 1, HEIGHT + 1, 0x0e0d12).setOrigin(0.5, 0).setDepth(TEXT_DEPTH);
    this.fill = scene.add.rectangle(0, 0, WIDTH, HEIGHT, color).setOrigin(0, 0).setDepth(TEXT_DEPTH);
  }

  /** ซ่อนเองเมื่อ HP เต็มหรือหมด */
  place(x: number, y: number, hp: number, maxHp: number): boolean {
    const shown = hp > 0 && hp < maxHp;
    this.back.setVisible(shown).setPosition(x, y);
    this.fill.setVisible(shown).setPosition(x - WIDTH / 2, y + 0.5);
    this.fill.scaleX = hp / maxHp;
    return shown;
  }

  destroy(): void {
    this.back.destroy();
    this.fill.destroy();
  }
}
