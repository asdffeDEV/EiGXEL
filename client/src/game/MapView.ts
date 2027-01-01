import { FOOTPRINT, GATE_RANGE, type GameMap, TILE } from "@mmo/shared";
import type * as Phaser from "phaser";
import { groundPlan, noise } from "./terrain.ts";
import type { Theme } from "./themes/types.ts";

/** ภาพ LPC 32 พิกเซลต่อช่อง ส่วนโลกในเกม 16 หน่วยต่อช่อง */
export const ART_TILE = 32;
export const ART_SCALE = TILE / ART_TILE;
export const FONT = "Noto Sans Thai, Leelawadee UI, Thonburi, Tahoma, sans-serif";
/** ข้อความในฉากต้องอยู่เหนือชั้นแสง */
export const TEXT_DEPTH = 100_000;

export function loadTheme(scene: Phaser.Scene, theme: Theme): void {
  for (const url of new Set([theme.base, ...Object.values(theme.ground).map((g) => g.url)])) scene.load.image(url, url);
  for (const art of Object.values(theme.objects)) {
    scene.load.spritesheet(art.url, art.url, { frameWidth: art.width, frameHeight: art.height });
  }
}

const MERCHANT = "/art/merchant/merchant.png";
export const loadMerchant = (scene: Phaser.Scene): void => { scene.load.image(MERCHANT, MERCHANT); };

/** วาดพื้น สิ่งของ พ่อค้า และข้อความประตูของแผนที่หนึ่งแห่ง */
export class MapView {
  private readonly parts: Phaser.GameObjects.GameObject[] = [];
  private readonly tall: Phaser.GameObjects.Sprite[] = [];
  private readonly gates: { x: number; y: number; label: Phaser.GameObjects.Text }[] = [];

  constructor(private readonly scene: Phaser.Scene, private readonly map: GameMap, private readonly theme: Theme) {
    this.drawGround();
    this.drawObjects();
    const { shop } = map;
    if (shop) {
      this.parts.push(scene.add.ellipse(shop.x, shop.y + 3, 15, 6, 0x000000, 0.35).setDepth(shop.y - 1));
      // เท้าอยู่ที่พิกเซล 61 ของภาพสูง 64 เหมือนผู้เล่น
      this.parts.push(scene.add.image(shop.x, shop.y + 4, MERCHANT).setOrigin(0.5, 61 / 64).setScale(ART_SCALE).setDepth(shop.y));
    }
    const { altar } = map;
    // แสงอยู่หลังแท่น
    if (altar) this.parts.push(scene.add.ellipse(altar.x, altar.y - 16, 22, 36, 0x966ee6, 0.28).setDepth(altar.y - 2), scene.add.ellipse(altar.x, altar.y + 7, 26, 10, 0x966ee6, 0.35).setDepth(altar.y - 2));
    const spots = [shop, altar, map.anvil].flatMap((spot) => (spot ? [{ ...spot, top: spot.y - TILE }] : []));
    for (const { x, y, text, top } of [...map.gates.map((gate) => ({ ...gate, top: gate.y })), ...spots]) {
      const label = scene.add.text(x, top - TILE, text, {
        fontFamily: FONT, fontSize: "7px", color: "#e2d8c3", align: "center", backgroundColor: "#0e0d12cc",
        padding: { x: 5, y: 3 }, wordWrap: { width: 130 },
      }).setOrigin(0.5, 1).setDepth(TEXT_DEPTH + 1).setVisible(false);
      this.gates.push({ x, y, label });
      this.parts.push(label);
    }
  }

  setTextResolution(resolution: number): void {
    for (const { label } of this.gates) label.setResolution(resolution);
  }

  /** ของที่บังตัวเราจางลง และข้อความประตูโผล่เมื่อเดินไปใกล้ */
  update(player: { x: number; y: number }): void {
    for (const sprite of this.tall) {
      const covers = sprite.depth > player.y && Math.abs(player.x - sprite.x) < sprite.displayWidth / 2
        && player.y > sprite.y - sprite.displayHeight && player.y - TILE * 1.5 < sprite.y;
      const alpha = covers ? 0.4 : 1;
      if (sprite.alpha !== alpha) sprite.setAlpha(sprite.alpha + (alpha - sprite.alpha) * 0.2);
    }
    for (const { x, y, label } of this.gates) label.setVisible(Math.hypot(player.x - x, player.y - y) < GATE_RANGE);
  }

  destroy(): void {
    for (const part of this.parts) part.destroy();
    this.scene.textures.remove(this.groundKey());
  }

  private groundKey(): string { return `ground:${this.map.id}`; }

  /** อบพื้นทั้งแผนที่เป็นภาพเดียว จึงวาดแค่ครั้งเดียวต่อเฟรม */
  private drawGround(): void {
    const key = this.groundKey();
    const canvas = this.scene.textures.createCanvas(key, this.map.width * ART_TILE, this.map.height * ART_TILE)!;
    for (const { url, frame, columns, x, y } of groundPlan(this.map, this.theme)) {
      const source = this.scene.textures.get(url).getSourceImage() as HTMLImageElement;
      canvas.context.drawImage(source, (frame % columns) * ART_TILE, Math.floor(frame / columns) * ART_TILE, ART_TILE, ART_TILE,
        x * ART_TILE, y * ART_TILE, ART_TILE, ART_TILE);
    }
    canvas.refresh();
    this.parts.push(this.scene.add.image(0, 0, key).setOrigin(0).setScale(ART_SCALE).setDepth(-2));
  }

  private drawObjects(): void {
    for (const { type, x, y } of this.map.objects) {
      const art = this.theme.objects[type];
      const bottom = (y + 1) * TILE;
      const sprite = this.scene.add.sprite((x + FOOTPRINT[type].w / 2) * TILE, bottom + art.foot * ART_SCALE, art.url)
        // ตัวละครที่ยืนต่ำกว่าขอบล่างของของชิ้นนั้นจึงบังอยู่ด้านหน้า
        .setOrigin(0.5, 1).setScale(ART_SCALE).setDepth(bottom - 1);
      this.parts.push(sprite);
      if (art.fps) {
        const key = `${art.url}:play`;
        if (!this.scene.anims.exists(key)) {
          this.scene.anims.create({ key, frames: this.scene.anims.generateFrameNumbers(art.url), frameRate: art.fps, repeat: -1 });
        }
        sprite.play(key);
      } else {
        sprite.setFrame(noise(x, y) % art.frames);
      }
      if (art.height > ART_TILE * 2) this.tall.push(sprite);
    }
  }
}
