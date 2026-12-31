import type * as Phaser from "phaser";
import type { PlayerView } from "../net/connection.ts";
import { CAPES, HELMETS, appearanceOf } from "./appearance.ts";
import { Interpolator } from "./interpolation.ts";
import { ART_SCALE, FONT, TEXT_DEPTH } from "./MapView.ts";
import { walkFrame } from "./walkCycle.ts";

const SIZE = 64;
/** แถวเท้าในช่องภาพ 64 พิกเซล */
const FEET = 61;
const BODY = ["cape-back", "body", "cape-front"];

export function loadKnight(scene: Phaser.Scene): void {
  for (const name of [...BODY, ...Array.from({ length: HELMETS }, (_, i) => `helmet-${i}`)]) {
    scene.load.spritesheet(name, `/art/knight/${name}.png`, { frameWidth: SIZE, frameHeight: SIZE });
  }
}

/** อัศวินหนึ่งคนบนจอ */
export class Avatar {
  readonly track = new Interpolator();
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly body: Phaser.GameObjects.Container;
  private readonly layers: Phaser.GameObjects.Sprite[];
  private readonly label: Phaser.GameObjects.Text;
  private distance = 0;
  private walkedAt = -Infinity;
  private last: { x: number; y: number };

  constructor(scene: Phaser.Scene, player: PlayerView, mine: boolean, now: number) {
    this.track.push(player, now);
    this.last = { x: player.x, y: player.y };
    const { helmet, cape } = appearanceOf(player.name);
    this.layers = [...BODY, `helmet-${helmet}`].map((name) => {
      const layer = scene.add.sprite(0, 0, name).setOrigin(0.5, FEET / SIZE).setScale(ART_SCALE);
      return name.startsWith("cape") ? layer.setTint(CAPES[cape]!) : layer;
    });
    this.shadow = scene.add.ellipse(player.x, player.y, 15, 6, 0x000000, 0.35);
    this.body = scene.add.container(player.x, player.y, this.layers);
    this.label = scene.add.text(player.x, player.y, player.name, {
      fontFamily: FONT, fontSize: "6px", color: mine ? "#ffd98a" : "#e2d8c3", stroke: "#0e0d12", strokeThickness: 1.5,
      padding: { top: 2, bottom: 1 },
    }).setOrigin(0.5, 1).setDepth(TEXT_DEPTH);
  }

  setTextResolution(resolution: number): void {
    this.label.setResolution(resolution);
  }

  place(player: PlayerView, { x, y }: { x: number; y: number }, now: number): void {
    const moved = Math.hypot(x - this.last.x, y - this.last.y);
    // ก้าวกระโดดไกลคือการย้ายตำแหน่ง ไม่ใช่การเดิน
    if (moved > 0.05 && moved < 32) {
      this.distance += moved;
      this.walkedAt = now;
    }
    this.last = { x, y };
    const frame = walkFrame(player.facing, this.distance, now - this.walkedAt < 100, now);
    for (const layer of this.layers) layer.setFrame(frame);
    const alpha = player.online ? 1 : 0.5;
    this.shadow.setPosition(x, y + 3).setDepth(y - 1).setAlpha(alpha);
    this.body.setPosition(x, y + 4).setDepth(y).setAlpha(alpha);
    this.label.setPosition(x, y - 21).setAlpha(alpha);
  }

  destroy(): void {
    this.shadow.destroy();
    this.body.destroy();
    this.label.destroy();
  }
}
