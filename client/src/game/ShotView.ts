import { type FxEvent, SHOTS, type ShotKind, type Vec } from "@mmo/shared";
import type * as Phaser from "phaser";

type Fired = Extract<FxEvent, { t: "shot" }>;
type Ended = Extract<FxEvent, { t: "shotEnd" }>;
/** กระสุนบินระดับอก ไม่ใช่ระดับเท้า */
const HEIGHT = 9;
const COLOR: Record<ShotKind, number> = { arrow: 0xd9c08a, pierce: 0xfff0b0, bolt: 0xb58cff, fireball: 0xff8a3c };

/** กระสุนบนจอ เดินภาพเองจากความเร็ว จบเมื่อเซิร์ฟเวอร์บอกหรือสุดระยะ */
export class ShotView {
  private readonly shots = new Map<number, { event: Fired; at: number; shape: Phaser.GameObjects.Graphics }>();

  constructor(private readonly scene: Phaser.Scene, private readonly onEnd: (at: Vec, kind: ShotKind, burst: number | undefined) => void) {}

  add(event: Fired, now: number): void {
    this.shots.set(event.id, { event, at: now, shape: this.draw(event.kind).setRotation(event.angle) });
    this.place(event.id, now);
  }

  end({ id, x, y, burst }: Ended): void {
    const shot = this.shots.get(id);
    if (!shot) return;
    this.remove(id);
    this.onEnd({ x, y: y - HEIGHT }, shot.event.kind, burst);
  }

  update(now: number): void { for (const id of this.shots.keys()) this.place(id, now); }

  clear(): void { for (const id of [...this.shots.keys()]) this.remove(id); }

  private place(id: number, now: number): void {
    const { event, at, shape } = this.shots.get(id)!;
    const { speed, range } = SHOTS[event.kind];
    const gone = ((now - at) / 1000) * speed;
    // เผื่อข่าวจบมาช้าหรือหายตอนเน็ตหลุด
    if (gone > range + speed) return this.remove(id);
    const away = Math.min(gone, range);
    shape.setPosition(event.x + Math.cos(event.angle) * away, event.y + Math.sin(event.angle) * away - HEIGHT).setDepth(shape.y + HEIGHT);
  }

  private remove(id: number): void {
    this.shots.get(id)!.shape.destroy();
    this.shots.delete(id);
  }

  private draw(kind: ShotKind): Phaser.GameObjects.Graphics {
    const shape = this.scene.add.graphics();
    const color = COLOR[kind];
    if (kind === "arrow" || kind === "pierce") {
      const long = kind === "pierce" ? 16 : 9;
      if (kind === "pierce") shape.lineStyle(4, color, 0.3).lineBetween(-long, 0, 4, 0);
      shape.lineStyle(1.2, color, 1).lineBetween(-long / 2, 0, 4, 0);
      return shape.fillStyle(0xe8edf2, 1).fillTriangle(7, 0, 3, -2, 3, 2);
    }
    const size = kind === "fireball" ? 5 : 3;
    return shape.fillStyle(color, 0.25).fillCircle(-size * 1.4, 0, size * 1.2).fillStyle(color, 0.35).fillCircle(0, 0, size * 1.7)
      .fillStyle(color, 1).fillCircle(0, 0, size).fillStyle(0xfff6e0, 0.95).fillCircle(0, 0, size * 0.5);
  }
}
