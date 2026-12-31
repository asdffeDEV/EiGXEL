import { facingOf } from "@mmo/shared";
import type * as Phaser from "phaser";
import type { PlayerView } from "../net/connection.ts";
import { CAPES, HELMETS, appearanceOf } from "./appearance.ts";
import { HealthBar } from "./bars.ts";
import { Interpolator } from "./interpolation.ts";
import { ART_SCALE, FONT, TEXT_DEPTH } from "./MapView.ts";
import { hurtFrame, slashFrame, walkFrame } from "./walkCycle.ts";

const SIZE = 64;
/** แถวเท้าในช่องภาพ 64 พิกเซล */
const FEET = 61;
/** ภาพดาบตอนฟันใช้ช่อง 192 พิกเซล ตัวอัศวินอยู่กลางช่อง */
const WIDE = 192;
const BODY = ["cape-back", "body", "cape-front"];
const SWORDS = ["front", "back"] as const;
const SWING_MS = 300;

export function loadKnight(scene: Phaser.Scene): void {
  for (const name of [...BODY, ...Array.from({ length: HELMETS }, (_, i) => `helmet-${i}`), ...SWORDS.map((side) => `sword-walk-${side}`)]) {
    scene.load.spritesheet(name, `/art/knight/${name}.png`, { frameWidth: SIZE, frameHeight: SIZE });
  }
  for (const side of SWORDS) {
    scene.load.spritesheet(`sword-slash-${side}`, `/art/knight/sword-slash-${side}.png`, { frameWidth: WIDE, frameHeight: WIDE });
  }
}

/** อัศวินหนึ่งคนบนจอ */
export class Avatar {
  readonly track = new Interpolator();
  x: number;
  y: number;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly guard: Phaser.GameObjects.Ellipse;
  private readonly body: Phaser.GameObjects.Container;
  private readonly layers: Phaser.GameObjects.Sprite[];
  private readonly swords: { side: (typeof SWORDS)[number]; sprite: Phaser.GameObjects.Sprite }[];
  private readonly label: Phaser.GameObjects.Text;
  private readonly bar: HealthBar;
  private distance = 0;
  private walkedAt = -Infinity;
  private swung = { at: -Infinity, facing: "down" };
  private diedAt: number | undefined;

  constructor(scene: Phaser.Scene, player: PlayerView, mine: boolean, now: number) {
    this.track.push(player, now);
    [this.x, this.y] = [player.x, player.y];
    const { helmet, cape } = appearanceOf(player.name);
    const sprite = (name: string) => scene.add.sprite(0, 0, name).setOrigin(0.5, FEET / SIZE).setScale(ART_SCALE);
    this.layers = [...BODY, `helmet-${helmet}`].map((name) => (name.startsWith("cape") ? sprite(name).setTint(CAPES[cape]!) : sprite(name)));
    this.swords = SWORDS.map((side) => ({ side, sprite: sprite(`sword-walk-${side}`) }));
    this.shadow = scene.add.ellipse(player.x, player.y, 15, 6, 0x000000, 0.35);
    this.guard = scene.add.ellipse(player.x, player.y, 24, 30, 0x7fb4e6, 0.18).setStrokeStyle(1, 0xbfe0ff, 0.9).setDepth(TEXT_DEPTH - 1);
    this.body = scene.add.container(player.x, player.y, [this.swords[1]!.sprite, ...this.layers, this.swords[0]!.sprite]);
    this.bar = new HealthBar(scene, 0x6fae5c);
    this.label = scene.add.text(player.x, player.y, "", {
      fontFamily: FONT, fontSize: "6px", color: mine ? "#ffd98a" : "#e2d8c3", stroke: "#0e0d12", strokeThickness: 1.5,
      padding: { top: 2, bottom: 1 },
    }).setOrigin(0.5, 1).setDepth(TEXT_DEPTH);
  }

  setTextResolution(resolution: number): void {
    this.label.setResolution(resolution);
  }

  /** จุดเหนือหัวสำหรับตัวเลขดาเมจ */
  get head(): { x: number; y: number } { return { x: this.x, y: this.y - 24 }; }

  swing(angle: number, now: number): void {
    this.swung = { at: now, facing: facingOf(Math.cos(angle), Math.sin(angle)) };
  }

  place(player: PlayerView, { x, y }: { x: number; y: number }, now: number, facing = player.facing): void {
    const moved = Math.hypot(x - this.x, y - this.y);
    // ก้าวกระโดดไกลคือการย้ายตำแหน่ง ไม่ใช่การเดิน
    if (moved > 0.05 && moved < 32) {
      this.distance += moved;
      this.walkedAt = now;
    }
    [this.x, this.y] = [x, y];
    this.diedAt = player.dead ? this.diedAt ?? now : undefined;
    this.pose(facing, now);
    const alpha = player.online ? 1 : 0.5;
    this.shadow.setPosition(x, y + 3).setDepth(y - 1).setAlpha(alpha);
    this.guard.setPosition(x, y - 9).setVisible(player.guarding && !player.dead);
    this.body.setPosition(x, y + 4).setDepth(y).setAlpha(alpha);
    const barShown = this.bar.place(x, y - 23, player.hp, player.maxHp);
    const name = `${player.name} Lv.${player.level}`;
    if (this.label.text !== name) this.label.setText(name);
    this.label.setPosition(x, y - (barShown ? 23 : 21)).setAlpha(alpha);
  }

  destroy(): void {
    for (const part of [this.shadow, this.guard, this.body, this.label, this.bar]) part.destroy();
  }

  private pose(facing: string, now: number): void {
    if (this.diedAt !== undefined) {
      const frame = hurtFrame(now - this.diedAt);
      for (const layer of this.layers) layer.setFrame(frame);
      // แถว 4 ของดาบคือท่าล้ม มีเฉพาะด้านหน้า
      for (const { side, sprite } of this.swords) this.hold(side, sprite, frame - 8 * 9, side === "front");
      return;
    }
    const progress = (now - this.swung.at) / SWING_MS;
    if (progress < 1) {
      const frame = slashFrame(this.swung.facing, progress);
      for (const layer of this.layers) layer.setFrame(frame);
      // แผ่นดาบมี 6 คอลัมน์ ส่วนแผ่นตัวมี 9
      const wide = (Math.floor(frame / 9) - 8) * 6 + (frame % 9);
      for (const { side, sprite } of this.swords) {
        sprite.setTexture(`sword-slash-${side}`, wide).setOrigin(0.5, (SIZE + FEET) / WIDE).setVisible(true);
      }
      return;
    }
    const frame = walkFrame(facing, this.distance, now - this.walkedAt < 100, now);
    for (const layer of this.layers) layer.setFrame(frame);
    // ดาบไม่มีท่ายืน ใช้ภาพแรกของแถวเดิน
    for (const { side, sprite } of this.swords) this.hold(side, sprite, frame < 36 ? frame : (Math.floor(frame / 9) - 4) * 9, true);
  }

  private hold(side: string, sprite: Phaser.GameObjects.Sprite, frame: number, visible: boolean): void {
    sprite.setVisible(visible);
    if (visible) sprite.setTexture(`sword-walk-${side}`, frame).setOrigin(0.5, FEET / SIZE);
  }
}
