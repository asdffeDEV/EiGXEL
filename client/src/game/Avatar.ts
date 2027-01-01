import { JOBS, type Job, facingOf, jobOf } from "@mmo/shared";
import type * as Phaser from "phaser";
import type { PlayerView } from "../net/connection.ts";
import { starred } from "../ui/format.ts";
import { CAPES, appearanceOf } from "./appearance.ts";
import { auraOf } from "./aura.ts";
import { HealthBar } from "./bars.ts";
import { Interpolator } from "./interpolation.ts";
import { JOB_ART, SIDES, type Side, attackFrame, layersOf, sheetsOf } from "./jobArt.ts";
import { ART_SCALE, FONT, TEXT_DEPTH } from "./MapView.ts";
import { hurtFrame, walkFrame } from "./walkCycle.ts";

const SIZE = 64;
/** แถวเท้าในช่องภาพ 64 พิกเซล */
const FEET = 61;

export function loadHeroes(scene: Phaser.Scene): void {
  for (const { url, size } of JOBS.flatMap(sheetsOf)) scene.load.spritesheet(url, url, { frameWidth: size, frameHeight: size });
}

/** ผู้เล่นหนึ่งคนบนจอ */
export class Avatar {
  readonly track = new Interpolator();
  x: number;
  y: number;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly aura: Phaser.GameObjects.Ellipse;
  private readonly guard: Phaser.GameObjects.Ellipse;
  private readonly body: Phaser.GameObjects.Container;
  private job: Job;
  private layers: Phaser.GameObjects.Sprite[] = [];
  private weapons: { side: Side; sprite: Phaser.GameObjects.Sprite }[] = [];
  private readonly label: Phaser.GameObjects.Text;
  private readonly bar: HealthBar;
  private distance = 0;
  private walkedAt = -Infinity;
  private swung = { at: -Infinity, facing: "down" };
  private diedAt: number | undefined;

  constructor(private readonly scene: Phaser.Scene, player: PlayerView, mine: boolean, now: number) {
    this.track.push(player, now);
    [this.x, this.y] = [player.x, player.y];
    this.shadow = scene.add.ellipse(player.x, player.y, 15, 6, 0x000000, 0.35);
    this.aura = scene.add.ellipse(player.x, player.y, 22, 10).setVisible(false);
    this.guard = scene.add.ellipse(player.x, player.y, 24, 30, 0x7fb4e6, 0.18).setStrokeStyle(1, 0xbfe0ff, 0.9).setDepth(TEXT_DEPTH - 1);
    this.body = scene.add.container(player.x, player.y);
    this.job = jobOf(player.job);
    this.dress(player.name);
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
    if (jobOf(player.job) !== this.job) {
      this.job = jobOf(player.job);
      this.dress(player.name);
    }
    this.diedAt = player.dead ? this.diedAt ?? now : undefined;
    this.pose(facing, now);
    const alpha = player.online ? 1 : 0.5;
    this.shadow.setPosition(x, y + 3).setDepth(y - 1).setAlpha(alpha);
    const color = player.dead ? undefined : auraOf(player.awakens);
    if (color !== undefined) this.aura.setFillStyle(color, 0.45).setStrokeStyle(1, color, 0.9);
    this.aura.setPosition(x, y + 3).setDepth(y - 1.5).setAlpha(alpha).setVisible(color !== undefined);
    this.guard.setPosition(x, y - 9).setVisible(player.guarding && !player.dead);
    this.body.setPosition(x, y + 4).setDepth(y).setAlpha(alpha);
    const barShown = this.bar.place(x, y - 23, player.hp, player.maxHp);
    const name = `${starred(player.name, player.awakens)} Lv.${player.level}`;
    if (this.label.text !== name) this.label.setText(name);
    this.label.setPosition(x, y - (barShown ? 23 : 21)).setAlpha(alpha);
  }

  destroy(): void {
    for (const part of [this.shadow, this.aura, this.guard, this.body, this.label, this.bar]) part.destroy();
  }

  /** สร้างชั้นภาพตามอาชีพ เรียกใหม่เมื่อเลือกอาชีพ */
  private dress(name: string): void {
    const { helmet, cape } = appearanceOf(name);
    const sprite = (url: string) => this.scene.add.sprite(0, 0, url).setOrigin(0.5, FEET / SIZE).setScale(ART_SCALE);
    this.body.removeAll(true);
    this.layers = layersOf(this.job, helmet).map(({ url, dyed }) => (dyed ? sprite(url).setTint(CAPES[cape]!) : sprite(url)));
    this.weapons = SIDES.map((side) => ({ side, sprite: sprite(JOB_ART[this.job].weapon.walk.url(side)) }));
    this.body.add([this.weapons[1]!.sprite, ...this.layers, this.weapons[0]!.sprite]);
  }

  private pose(facing: string, now: number): void {
    const { columns, attack, weaponFalls } = JOB_ART[this.job];
    if (this.diedAt !== undefined) {
      const frame = hurtFrame(now - this.diedAt, columns);
      for (const layer of this.layers) layer.setFrame(frame);
      // แถว 4 ของดาบคือท่าล้ม มีเฉพาะด้านหน้า
      for (const weapon of this.weapons) this.hold(weapon, "walk", 4, frame % columns, weaponFalls && weapon.side === "front");
      return;
    }
    const progress = (now - this.swung.at) / attack.ms;
    const attacking = progress < 1;
    const frame = attacking ? attackFrame(this.job, this.swung.facing, progress) : walkFrame(facing, this.distance, now - this.walkedAt < 100, now, columns);
    for (const layer of this.layers) layer.setFrame(frame);
    const row = Math.floor(frame / columns);
    // อาวุธไม่มีท่ายืน ใช้ภาพแรกของแถวเดิน
    const column = row >= 4 && row < 8 ? 0 : frame % columns;
    for (const weapon of this.weapons) this.hold(weapon, attacking ? "attack" : "walk", row % 4, column, true);
  }

  private hold({ side, sprite }: { side: Side; sprite: Phaser.GameObjects.Sprite }, pose: "walk" | "attack", row: number, column: number, visible: boolean): void {
    sprite.setVisible(visible);
    if (!visible) return;
    const { url, size, columns } = JOB_ART[this.job].weapon[pose];
    // ธนูท่าเดินมีภาพน้อยกว่าตัวหนึ่งภาพ
    sprite.setTexture(url(side), row * columns + Math.min(column, columns - 1)).setOrigin(0.5, ((size - SIZE) / 2 + FEET) / size);
  }
}
