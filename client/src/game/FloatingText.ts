import type * as Phaser from "phaser";
import { FONT, TEXT_DEPTH } from "./MapView.ts";

const LIFE_MS = 800;
const RISE = 16;
const MAX = 60;
const STYLES = {
  deal: { color: "#f7f1e1", size: 8 },
  crit: { color: "#ffd257", size: 12 },
  hurt: { color: "#ff7460", size: 9 },
  dodge: { color: "#bcd6ee", size: 7 },
  xp: { color: "#8fd0ff", size: 8 },
  gold: { color: "#ffd257", size: 8 },
  heal: { color: "#8fe36b", size: 9 },
  level: { color: "#ffd257", size: 11 },
};
export type FloatingStyle = keyof typeof STYLES;

/** ข้อความลอยเหนือหัว ใช้ชิ้นเดิมซ้ำเพื่อไม่ให้สร้างข้อความใหม่ทุกครั้งที่ฟัน */
export class FloatingText {
  private readonly free: Phaser.GameObjects.Text[] = [];
  private readonly live: { text: Phaser.GameObjects.Text; x: number; y: number; born: number }[] = [];
  private count = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly still: boolean) {}

  show(message: string, style: FloatingStyle, at: { x: number; y: number }, now: number, resolution: number): void {
    if (this.live.length >= MAX) this.free.push(this.live.shift()!.text);
    const { color, size } = STYLES[style];
    const text = this.free.pop() ?? this.scene.add.text(0, 0, "", {
      fontFamily: FONT, fontStyle: "bold", stroke: "#0e0d12", strokeThickness: 2, padding: { top: 3, bottom: 2, left: 1, right: 1 },
    }).setOrigin(0.5, 1).setDepth(TEXT_DEPTH + 2);
    text.setFontSize(size).setColor(color).setResolution(resolution).setText(message).setVisible(true).setAlpha(1);
    // สลับซ้ายขวาเล็กน้อยเพื่อไม่ให้ตัวเลขที่มาติดกันทับกัน
    const x = at.x + ((this.count++ % 3) - 1) * 7;
    text.setPosition(x, at.y);
    this.live.push({ text, x, y: at.y, born: now });
  }

  update(now: number): void {
    while (this.live[0] && now - this.live[0].born > LIFE_MS) this.free.push(this.live.shift()!.text.setVisible(false));
    for (const { text, x, y, born } of this.live) {
      const progress = (now - born) / LIFE_MS;
      if (!this.still) text.setPosition(x, y - RISE * (1 - (1 - progress) ** 2));
      text.setAlpha(Math.min(1, (1 - progress) * 2.5));
    }
  }
}
