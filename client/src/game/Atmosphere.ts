import { type GameMap, TILE } from "@mmo/shared";
import * as Phaser from "phaser";
import { viewArea } from "./camera.ts";
import { ambientFor, flicker, toColor } from "./lighting.ts";
import type { Theme } from "./themes/types.ts";

/** ชั้นแสงอยู่เหนือทุกอย่างในฉาก แต่อยู่ใต้ชื่อผู้เล่น */
const LIGHT_DEPTH = 50_000;
/** หนึ่งจุดของแผนที่แสงกว้างกี่พิกเซลจอ แสงเบลออยู่แล้วจึงไม่ต้องละเอียด */
const COARSE = 4;
const GLOW = 128;
const RADIUS = { torch: 90, window: 58, player: 65 };
const EMBER_MS = 160;

/** ความมืด แสงไฟ หมอก และสะเก็ดไฟ */
export class Atmosphere {
  brightness = 50;
  private readonly lightMap: Phaser.GameObjects.RenderTexture | undefined;
  private readonly fog: Phaser.GameObjects.TileSprite;
  private readonly embers: Phaser.GameObjects.Particles.ParticleEmitter | undefined;
  private readonly dark: Phaser.GameObjects.Rectangle | undefined;
  private nextEmber = 0;

  /** still = ผู้เล่นตั้งเครื่องให้ลดการเคลื่อนไหว */
  constructor(private readonly scene: Phaser.Scene, private readonly map: GameMap, private readonly theme: Theme, private readonly still: boolean) {
    const [width, height] = [map.width * TILE, map.height * TILE];
    this.makeTextures();
    if (scene.game.renderer.type === Phaser.WEBGL) {
      this.lightMap = scene.add.renderTexture(0, 0, 16, 16).setOrigin(0).setDepth(LIGHT_DEPTH).setBlendMode(Phaser.BlendModes.MULTIPLY);
      this.lightMap.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    } else {
      // Canvas ย้อมสีไฟไม่ได้ จึงใช้ความมืดคงที่
      this.dark = scene.add.rectangle(0, 0, width, height, 0x0b1020, 0.42).setOrigin(0).setDepth(LIGHT_DEPTH);
    }
    this.fog = scene.add.tileSprite(0, 0, width, height, "fog").setOrigin(0).setDepth(LIGHT_DEPTH + 1)
      .setTint(theme.fog.color).setAlpha(theme.fog.alpha);
    if (theme.particles === "embers" && !still) {
      this.embers = scene.add.particles(0, 0, "ember", {
        emitting: false, lifespan: 1400, speedY: { min: -26, max: -12 }, speedX: { min: -7, max: 7 }, alpha: { start: 0.9, end: 0 },
      }).setDepth(LIGHT_DEPTH + 2);
    }
  }

  update(now: number, player: { x: number; y: number }): void {
    if (!this.still) this.fog.setTilePosition(now * 0.006, now * 0.002);
    const camera = this.scene.cameras.main;
    const { left, top, width, height } = viewArea(player, camera, this.map);
    this.drawLight(now, player, left, top, width, height, COARSE / camera.zoom);
    if (this.embers && now >= this.nextEmber) {
      this.nextEmber = now + EMBER_MS;
      const torches = this.map.lights.filter((l) => l.kind === "torch" && l.x > left && l.y > top && l.x < left + width && l.y < top + height);
      const torch = torches[Math.floor(Math.random() * torches.length)];
      if (torch) this.embers.emitParticleAt(torch.x + Math.random() * 6 - 3, torch.y - 4, 1);
    }
  }

  destroy(): void {
    for (const part of [this.lightMap, this.dark, this.fog, this.embers]) part?.destroy();
  }

  private drawLight(now: number, player: { x: number; y: number }, left: number, top: number, w: number, h: number, unit: number): void {
    const { lightMap } = this;
    if (!lightMap) return;
    const [columns, rows] = [Math.ceil(w / unit / 2) * 2, Math.ceil(h / unit / 2) * 2];
    if (lightMap.width !== columns || lightMap.height !== rows) lightMap.resize(columns, rows);
    lightMap.setPosition(left, top).setScale(unit);
    lightMap.clear().fill(toColor(ambientFor(this.theme.light.ambient, this.brightness)), 1);
    const shine = (x: number, y: number, radius: number, color: number, strength: number) => {
      if (x + radius < left || y + radius < top || x - radius > left + w || y - radius > top + h) return;
      // stamp จำสีแยกแต่ละดวง ส่วน draw อ่านค่าตอนวาดจริง ทุกดวงจะได้สีเดียวกัน
      lightMap.stamp("glow", undefined, (x - left) / unit, (y - top) / unit, {
        scale: (radius * 2) / unit / GLOW, tint: color, alpha: strength, blendMode: Phaser.BlendModes.ADD,
      });
    };
    this.map.lights.forEach(({ x, y, kind }, i) => {
      const pulse = this.still ? 1 : flicker(now, i);
      shine(x, y, RADIUS[kind] * pulse, this.theme.light[kind], (kind === "torch" ? 0.85 : 0.7) * pulse);
    });
    shine(player.x, player.y - 8, RADIUS.player, 0xa9b8dc, 0.42);
    lightMap.render();
  }

  private makeTextures(): void {
    const { textures } = this.scene;
    if (textures.exists("glow")) return;
    const glow = textures.createCanvas("glow", GLOW, GLOW)!;
    const light = glow.context.createRadialGradient(GLOW / 2, GLOW / 2, 0, GLOW / 2, GLOW / 2, GLOW / 2);
    for (const [stop, alpha] of [[0, 1], [0.25, 0.62], [0.55, 0.22], [1, 0]] as const) light.addColorStop(stop, `rgba(255,255,255,${alpha})`);
    glow.context.fillStyle = light;
    glow.context.fillRect(0, 0, GLOW, GLOW);
    glow.refresh();
    textures.get("glow").setFilter(Phaser.Textures.FilterMode.LINEAR);

    const size = 512;
    const fog = textures.createCanvas("fog", size, size)!;
    for (let i = 0; i < 26; i++) {
      const [x, y, r] = [(i * 197) % size, (i * 331) % size, 60 + ((i * 53) % 70)];
      // วาดซ้ำข้ามขอบเพื่อให้ภาพต่อกันสนิท
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          const puff = fog.context.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
          puff.addColorStop(0, "rgba(255,255,255,0.34)");
          puff.addColorStop(1, "rgba(255,255,255,0)");
          fog.context.fillStyle = puff;
          fog.context.fillRect(0, 0, size, size);
        }
      }
    }
    fog.refresh();
    textures.get("fog").setFilter(Phaser.Textures.FilterMode.LINEAR);

    const ember = textures.createCanvas("ember", 1, 1)!;
    ember.context.fillStyle = "#ffa24a";
    ember.context.fillRect(0, 0, 1, 1);
    ember.refresh();
  }
}
