import { MONSTERS, type MonsterKind } from "@mmo/shared";
import * as Phaser from "phaser";
import type { MonsterView } from "../net/connection.ts";
import { HealthBar } from "./bars.ts";
import { CREATURES, creatureFrame } from "./creatureFrames.ts";
import { Interpolator } from "./interpolation.ts";
import { ART_SCALE, FONT, TEXT_DEPTH } from "./MapView.ts";

const SIZE = 64;
const FEET = 61;
const HEAD: Record<MonsterKind, number> = { slime: 17, wolf: 24, goblin: 28 };
const DEATH_MS = 500;
const FADE_MS = 700;
const FLASH_MS = 90;

export function loadCreatures(scene: Phaser.Scene): void {
  for (const { url } of Object.values(CREATURES)) scene.load.spritesheet(url, url, { frameWidth: SIZE, frameHeight: SIZE });
}

/** มอนสเตอร์หนึ่งตัวบนจอ */
export class Creature {
  readonly track = new Interpolator();
  x: number;
  y: number;
  private readonly kind: MonsterKind;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly label: Phaser.GameObjects.Text;
  private readonly bar: HealthBar;
  private facing: string;
  private walked = 0;
  private walkedAt = -Infinity;
  private attackSince: number | undefined;
  private flashUntil = 0;
  private diedAt: number | undefined;

  constructor(scene: Phaser.Scene, view: MonsterView, now: number) {
    this.kind = view.kind;
    this.track.push(view, now);
    [this.x, this.y, this.facing] = [view.x, view.y, view.facing];
    const { radius, name } = MONSTERS[this.kind];
    this.shadow = scene.add.ellipse(view.x, view.y, radius * 2.2, radius * 0.9, 0x000000, 0.35);
    this.sprite = scene.add.sprite(view.x, view.y, CREATURES[this.kind].url).setOrigin(0.5, FEET / SIZE).setScale(ART_SCALE);
    this.bar = new HealthBar(scene, 0xd0503f);
    this.label = scene.add.text(view.x, view.y, `${name} Lv.${view.level}`, {
      fontFamily: FONT, fontSize: "5.5px", color: "#f0c9b8", stroke: "#0e0d12", strokeThickness: 1.5, padding: { top: 2, bottom: 1 },
    }).setOrigin(0.5, 1).setDepth(TEXT_DEPTH).setVisible(false);
  }

  setTextResolution(resolution: number): void { this.label.setResolution(resolution); }

  /** จุดเหนือหัวสำหรับตัวเลขดาเมจ */
  get head(): { x: number; y: number } { return { x: this.x, y: this.y - HEAD[this.kind] }; }

  flash(now: number): void { this.flashUntil = now + FLASH_MS; }

  die(now: number): void { this.diedAt ??= now; }

  /** ศพที่จางหมดแล้ว */
  isGone(now: number): boolean { return this.diedAt !== undefined && now - this.diedAt > DEATH_MS + FADE_MS; }

  place(view: MonsterView, now: number): void {
    const { x, y } = this.track.at(now);
    const moved = Math.hypot(x - this.x, y - this.y);
    if (moved > 0.02 && moved < 32) {
      this.walked += moved;
      this.walkedAt = now;
    }
    [this.x, this.y, this.facing] = [x, y, view.facing];
    this.attackSince = view.pose === "attack" ? this.attackSince ?? now : undefined;
    const { walk, stride } = CREATURES[this.kind];
    if (this.attackSince !== undefined) this.show("attack", (now - this.attackSince) / MONSTERS[this.kind].windupMs);
    else if (now - this.walkedAt < 100) this.show("walk", (this.walked / (stride * walk)) % 1);
    else this.show("stand", 0);
    const alpha = view.pose === "return" ? 0.55 : 1;
    this.sprite.setPosition(x, y + 4).setDepth(y).setAlpha(alpha);
    this.shadow.setPosition(x, y + 3).setDepth(y - 1).setAlpha(alpha * 0.35);
    if (now < this.flashUntil) this.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    else if (view.slowed) this.sprite.setTint(0x8fc4ff).setTintMode(Phaser.TintModes.MULTIPLY);
    else this.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    const hurt = this.bar.place(x, y - HEAD[this.kind], view.hp, view.maxHp);
    this.label.setVisible(hurt).setPosition(x, y + 14);
  }

  /** เล่นท่าตายแล้วจาง เรียกแทน place หลังตาย */
  placeCorpse(now: number): void {
    const since = now - (this.diedAt ?? now);
    const progress = Math.min(1, since / DEATH_MS);
    this.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
    this.show("die", progress);
    if (CREATURES[this.kind].death === 0) this.sprite.setScale(ART_SCALE * (1 + progress * 0.5), ART_SCALE * (1 - progress * 0.75));
    const alpha = 1 - Math.max(0, since - DEATH_MS) / FADE_MS;
    this.sprite.setDepth(this.y - 1).setAlpha(Math.max(0, alpha));
    this.shadow.setVisible(false);
    this.bar.place(this.x, this.y, 0, 1);
    this.label.setVisible(false);
  }

  destroy(): void {
    for (const part of [this.shadow, this.sprite, this.label, this.bar]) part.destroy();
  }

  private show(pose: Parameters<typeof creatureFrame>[1], progress: number): void {
    this.sprite.setFrame(creatureFrame(this.kind, pose, this.facing, progress));
  }
}
